import { badRequest, conflict } from '../shared/errors.js';
import { isIsoDate } from '../shared/clock.js';

// PA3 §4.3 C3 Campaign. Every status change goes through one of the operations below (§4.5, BR-09).

export const CampaignStatus = Object.freeze({
  DRAFT: 'DRAFT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  ACTIVE: 'ACTIVE',
  REJECTED: 'REJECTED',
  CLOSED: 'CLOSED',
});

// Messages of the Create Campaign screen (PA3 §6.2.3) and of UC-11 E3 / UC-13 E1, E4, E5.
export const Messages = Object.freeze({
  title: 'Enter a title of up to 150 characters.',
  summary: 'Write a summary of up to 200 characters.',
  story: 'Tell donors what the campaign is for.',
  goalAmount: 'Enter a goal greater than 0 VND.',
  deadline: 'Choose an end date after today.',
  cover: 'Choose a PNG or JPG cover image.',
  invalidFields: 'Some campaign information is missing or invalid. Correct the fields below.',
  changed: 'This campaign has changed. Refresh the page to see its current status.',
  unchangedRejected: 'Change the campaign before sending it for review again.',
  notPending: 'This campaign is no longer pending. Refresh the list.',
  deadlinePassed:
    'The deadline has passed. Reject the campaign with a reason so that the organizer can set a new deadline.',
  reasonRequired: 'Explain what must be corrected before resubmission.',
});

const TITLE_MAX = 150;
const SUMMARY_MAX = 200;
// The fields of BR-02 (with the summary added by PA3 §8 row 4).
const BR02_FIELDS = ['category', 'title', 'summary', 'story', 'goalAmount', 'deadline', 'coverImageUrl'];

const blank = (value) => value === null || value === undefined || String(value).trim() === '';

/**
 * CampaignData: the editable fields sent by the organizer. A key that is absent is left unchanged;
 * an empty value clears an optional field. Values arrive as strings from a multipart form.
 */
export function parseCampaignData(body = {}) {
  const data = {};
  const text = (key) => {
    if (!(key in body)) return;
    const value = body[key];
    data[key] = blank(value) ? null : String(value).trim();
  };
  text('title');
  text('summary');
  text('story');
  if ('category' in body) {
    if (!['Education', 'Health', 'Environment', 'Disaster relief', 'Animals'].includes(body.category))
      throw badRequest('Invalid category.');
    data.category = body.category;
  }
  if ('goalAmount' in body) {
    const raw = body.goalAmount;
    if (blank(raw)) data.goalAmount = null;
    else {
      const normalized = String(raw).trim();
      data.goalAmount = /^\d+$/.test(normalized) ? Number(normalized) : Number.NaN;
    }
  }
  if ('deadline' in body) data.deadline = blank(body.deadline) ? null : String(body.deadline).trim();
  return data;
}

export class Campaign {
  constructor(props) {
    this.id = props.id ?? null;
    this.organizerId = props.organizerId;
    this.organizerName = props.organizerName ?? null;
    this.title = props.title;
    this.summary = props.summary ?? null;
    this.category = props.category ?? 'Education';
    this.story = props.story ?? null;
    this.coverImageUrl = props.coverImageUrl ?? null;
    this.coverPublicId = props.coverPublicId ?? null;
    this.goalAmount = props.goalAmount ?? null;
    this.deadline = props.deadline ?? null;
    this.amountRaised = props.amountRaised ?? 0;
    this.status = props.status ?? CampaignStatus.DRAFT;
    this.rejectionReason = props.rejectionReason ?? null;
    this.createdAt = props.createdAt ?? null;
    this.updatedAt = props.updatedAt ?? null;
    this.closedAt = props.closedAt ?? null;
  }

  /**
   * Static factory: new campaign in DRAFT; title required, and a filled field must be valid.
   * With submitDate (today) the campaign is about to be submitted: every BR-02 field is checked at once (UC-10 E1).
   */
  static create(organizerId, data, cover, submitDate = null) {
    const campaign = new Campaign({ organizerId, status: CampaignStatus.DRAFT, amountRaised: 0 });
    const next = { ...campaign.#fields(), ...data };
    if (cover) Object.assign(next, { coverImageUrl: cover.url, coverPublicId: cover.publicId });
    Campaign.#assertValid(submitDate ? Campaign.#submissionErrors(next, submitDate) : Campaign.#draftErrors(next));
    campaign.#apply(next);
    return campaign;
  }

  /** DRAFT → PENDING_APPROVAL if all BR-02 fields are valid (UC-10, UC-11 A4). */
  submitForReview(today) {
    if (this.status !== CampaignStatus.DRAFT) throw conflict(Messages.changed, 'STATUS_CHANGED');
    Campaign.#assertValid(Campaign.#submissionErrors(this.#fields(), today));
    this.status = CampaignStatus.PENDING_APPROVAL;
  }

  /** PENDING_APPROVAL → ACTIVE (UC-13); refused if the deadline is before today (UC-13 E5). */
  approve(today) {
    if (this.status !== CampaignStatus.PENDING_APPROVAL) throw conflict(Messages.notPending, 'NOT_PENDING');
    if (!this.deadline || this.deadline < today) throw conflict(Messages.deadlinePassed, 'DEADLINE_PASSED');
    this.status = CampaignStatus.ACTIVE;
  }

  /** PENDING_APPROVAL → REJECTED; a reason that is not blank is required (BR-15). */
  reject(reason) {
    if (this.status !== CampaignStatus.PENDING_APPROVAL) throw conflict(Messages.notPending, 'NOT_PENDING');
    if (blank(reason)) throw badRequest(Messages.reasonRequired, { reason: Messages.reasonRequired });
    this.status = CampaignStatus.REJECTED;
    this.rejectionReason = String(reason).trim();
  }

  /**
   * Edits a DRAFT, REJECTED or ACTIVE campaign (UC-11). REJECTED → DRAFT (A3); an ACTIVE campaign whose BR-02 field
   * changes → PENDING_APPROVAL and is hidden until approved again (step 9). Without a change both keep their status. PENDING_APPROVAL and CLOSED are refused.
   * With submit the edited DRAFT or REJECTED campaign is about to be submitted: every BR-02 field is checked at once.
   * Returns true if something changed.
   */
  updateDetails(data, cover, today, submit = false) {
    const editable = [CampaignStatus.DRAFT, CampaignStatus.REJECTED, CampaignStatus.ACTIVE];
    if (!editable.includes(this.status)) throw conflict(Messages.changed, 'STATUS_CHANGED');

    const current = this.#fields();
    const next = { ...current, ...data };
    if (cover) Object.assign(next, { coverImageUrl: cover.url, coverPublicId: cover.publicId });
    const changed = BR02_FIELDS.some((key) => next[key] !== current[key]);

    if (this.status === CampaignStatus.ACTIVE) {
      if (!changed) return false;
      Campaign.#assertValid(Campaign.#submissionErrors(next, today));
      this.#apply(next);
      this.status = CampaignStatus.PENDING_APPROVAL;
      return true;
    }

    if (this.status === CampaignStatus.REJECTED && !changed) return false;
    Campaign.#assertValid(submit ? Campaign.#submissionErrors(next, today) : Campaign.#draftErrors(next));
    this.#apply(next);
    if (this.status === CampaignStatus.REJECTED) this.status = CampaignStatus.DRAFT;
    return true;
  }

  /** ACTIVE → CLOSED, by the organizer (FR-03.3) or by CampaignService.closeExpired after the deadline day (BR-09). */
  close(now) {
    if (this.status !== CampaignStatus.ACTIVE) throw conflict(Messages.changed, 'STATUS_CHANGED');
    this.status = CampaignStatus.CLOSED;
    this.closedAt = now;
  }

  /** True only if ACTIVE and today ≤ deadline, today in Vietnam time (BR-10). */
  canReceiveDonation(today) {
    return this.status === CampaignStatus.ACTIVE && Boolean(this.deadline) && today <= this.deadline;
  }

  /** amountRaised += amount; used only inside the donation transaction (BR-08). */
  addDonation(amount) {
    this.amountRaised += amount;
  }

  /** min(100, amountRaised × 100 / goalAmount) for the progress bar (FR-05.2). */
  progressPercent() {
    if (!this.goalAmount) return 0;
    return Math.min(100, Math.floor((this.amountRaised * 100) / this.goalAmount));
  }

  isPublic() {
    return this.status === CampaignStatus.ACTIVE || this.status === CampaignStatus.CLOSED;
  }

  toJSON() {
    return {
      id: this.id,
      organizerId: this.organizerId,
      organizerName: this.organizerName,
      title: this.title,
      category: this.category,
      summary: this.summary,
      story: this.story,
      coverImageUrl: this.coverImageUrl,
      goalAmount: this.goalAmount,
      deadline: this.deadline,
      amountRaised: this.amountRaised,
      progressPercent: this.progressPercent(),
      status: this.status,
      rejectionReason: this.status === CampaignStatus.REJECTED ? this.rejectionReason : null,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      closedAt: this.closedAt,
    };
  }

  #fields() {
    return {
      category: this.category,
      title: this.title ?? null,
      summary: this.summary,
      story: this.story,
      goalAmount: this.goalAmount,
      deadline: this.deadline,
      coverImageUrl: this.coverImageUrl,
      coverPublicId: this.coverPublicId,
    };
  }

  #apply(fields) {
    Object.assign(this, fields);
  }

  static #draftErrors(f) {
    const errors = {};
    if (blank(f.title) || f.title.length > TITLE_MAX) errors.title = Messages.title;
    if (!blank(f.summary) && f.summary.length > SUMMARY_MAX) errors.summary = Messages.summary;
    if (f.goalAmount !== null && f.goalAmount !== undefined && !validGoal(f.goalAmount))
      errors.goalAmount = Messages.goalAmount;
    if (!blank(f.deadline) && !isIsoDate(f.deadline)) errors.deadline = Messages.deadline;
    return errors;
  }

  static #submissionErrors(f, today) {
    const errors = Campaign.#draftErrors(f);
    if (blank(f.summary)) errors.summary = Messages.summary;
    if (blank(f.story)) errors.story = Messages.story;
    if (!validGoal(f.goalAmount)) errors.goalAmount = Messages.goalAmount;
    if (blank(f.deadline) || !isIsoDate(f.deadline) || f.deadline <= today) errors.deadline = Messages.deadline;
    if (blank(f.coverImageUrl)) errors.cover = Messages.cover;
    return errors;
  }

  static #assertValid(errors) {
    if (Object.keys(errors).length) throw badRequest(Messages.invalidFields, errors);
  }
}

function validGoal(value) {
  return Number.isSafeInteger(value) && value > 0;
}
