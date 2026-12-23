"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryStates, parseAsString, parseAsBoolean } from "nuqs";
import { useRouter, usePathname } from "next/navigation";
import type { Campaign, Post, Donation, Member, Account, Bootstrap, Reaction } from "./types";
import { api, ApiError, type FieldErrors } from "./api";

// The demo wallet is shown everywhere (PA2 FR-05.1, UC-16). Only the value "false" at build time leaves VNPay alone.
export const SHOW_DEMO_WALLET = process.env.NEXT_PUBLIC_SHOW_DEMO_WALLET !== "false";
// VNPay (F09, optional) stays in the application, but the donation form offers it only with the value "true".
export const SHOW_VNPAY_DONATION = !SHOW_DEMO_WALLET || process.env.NEXT_PUBLIC_SHOW_VNPAY_DONATION === "true";
const defaultPaymentMethod = SHOW_DEMO_WALLET ? "wallet" : "sandbox";

const guest: Account = { id: "", loggedIn: false, name: "Guest", email: "", role: "Guest", roles: [], bio: "" };
const emptyCampaign: Campaign = {
  id: "",
  ownerId: "",
  title: "Campaign unavailable",
  organizer: "",
  category: "Education",
  raised: 0,
  goal: 0,
  donors: 0,
  days: 0,
  status: "",
  story: "",
  summary: "",
  endDate: "",
};
const emptyMember: Member = { id: "", name: "Account unavailable", email: "", role: "", roles: [] };
type Modal =
  "" | "login" | "register" | "share" | "report" | "edit-post" | "delete-post" | "close-campaign" | "change-role";
/** The protected page named in ?next= of the login page, or "" when it is not one we return to. */
function requestedPage() {
  const next = new URLSearchParams(window.location.search).get("next") || "";
  const allowed =
    /^\/(profile(?:\/edit)?|donations|my-posts|my-campaigns|campaigns\/create|community\/create|campaigns\/[0-9a-f-]{36}\/donate|admin\/(?:users|campaigns|reports|posts)(?:\/[0-9a-f-]{36})?)$/i.test(
      next,
    );
  return allowed ? next : "";
}
export function useImpactController() {
  const router = useRouter();
  const pathname = usePathname();
  const path = pathname || "/campaigns";
  const [account, setAccount] = useState<Account>(guest);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [balance, setBalance] = useState(0);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  // null until the API has answered; the API itself also refuses Google sign-in when it is disabled.
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [googleLinked, setGoogleLinked] = useState(false);
  // The demo wallet is the standard way to donate (PA2 UC-16); VNPay is the simulated gateway of F09.
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "sandbox">(defaultPaymentMethod);
  const donationAttempt = useRef<{ key: string; id: string } | null>(null);
  const [publicDonations, setPublicDonations] = useState<Donation[]>([]);
  const [donorsFailed, setDonorsFailed] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postImage, setPostImage] = useState("");
  const [chosenCampaign, setPostCampaign] = useState("");
  const [editBody, setEditBody] = useState("");
  const draftOwner = useRef(guest.id);
  const clearDraft = useCallback(() => {
    setPostTitle("");
    setPostBody("");
    setPostImage("");
    setPostCampaign("");
  }, []);
  const refresh = useCallback(async () => {
    const data = await api<Bootstrap>("/web/bootstrap");
    const nextAccount = data.account || guest;
    if (draftOwner.current !== nextAccount.id) {
      draftOwner.current = nextAccount.id;
      clearDraft();
      setEditBody("");
    }
    setAccount(nextAccount);
    setCampaigns(data.campaigns);
    setPosts(data.posts);
    setDonations(data.donations);
    setMembers(data.members);
    setBalance(data.balance);
    setLoadError("");
    setReady(true);
    return data;
  }, [clearDraft]);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) return refresh();
      })
      .catch((e) => {
        if (active) {
          setLoadError(e.message);
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, [refresh]);
  useEffect(() => {
    let active = true;
    api<{ enabled: boolean }>("/auth/google/status")
      .then((d) => {
        if (active) setGoogleEnabled(Boolean(d.enabled));
      })
      .catch(() => {
        if (active) setGoogleEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    if (!account.loggedIn) {
      return;
    }
    api<{ linked: boolean }>("/auth/google/linked")
      .then((d) => {
        if (active) setGoogleLinked(Boolean(d.linked));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [account.loggedIn]);
  const [modal, setModal] = useState<Modal>("");
  const [notice, setNotice] = useState("");
  const [menu, setMenu] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [{ q: search, category, status, sort, tab, more: expanded }, setQuery] = useQueryStates(
    {
      q: parseAsString.withDefault(""),
      category: parseAsString.withDefault("All"),
      status: parseAsString.withDefault(""),
      sort: parseAsString.withDefault("Most urgent"),
      tab: parseAsString.withDefault("Story"),
      more: parseAsBoolean.withDefault(false),
    },
    { history: "push", shallow: true },
  );
  const setSearch = (q: string) => void setQuery({ q, more: false });
  const setCategory = (category: string) => void setQuery({ category, more: false });
  const setStatus = (status: string) => void setQuery({ status });
  const setSort = (sort: string) => void setQuery({ sort, more: false });
  const setTab = (tab: string) => void setQuery({ tab });
  const setExpanded = (more: boolean) => void setQuery({ more });
  const [selectedCampaign, setSelectedCampaign] = useState("");
  const [selectedPost, setSelectedPost] = useState("");
  const [selectedMember, setSelectedMember] = useState("");
  const [role, setRole] = useState<string[]>([]);
  const [decision, setDecision] = useState("Approved");
  const [reason, setReason] = useState("");
  const [reportReason, setReportReason] = useState("");
  const reportReasons = Object.fromEntries(posts.map((p) => [p.id, p.reportReason || ""]));
  const [amount, setAmount] = useState(100000);
  // The step belongs to one campaign, so the form of another campaign starts at the first step.
  const [donation, setDonation] = useState({ campaign: "", step: 0 });
  const [donationMessage, setDonationMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [campaignImage, setCampaignImage] = useState("");
  const [campaignTitle, setCampaignTitle] = useState("");
  const [campaignSummary, setCampaignSummary] = useState("");
  const [campaignStory, setCampaignStory] = useState("");
  const [campaignGoal, setCampaignGoal] = useState("50000000");
  const [campaignEnd, setCampaignEnd] = useState("");
  const [campaignCategory, setCampaignCategory] = useState("Education");
  const [editingCampaign, setEditingCampaign] = useState<string | null>(null);
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authConfirm, setAuthConfirm] = useState("");
  const [authFailure, setAuthFailure] = useState<{ at: string; errors: Record<string, string> }>({
    at: "",
    errors: {},
  });
  const authScreen = path === "/login" || path === "/register";
  const adminScreen = path.startsWith("/admin/");
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const googleError = params.get("googleError");
    if (!googleError) return;
    params.delete("googleError");
    const qs = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : ""));
    let clearTimer: number | undefined;
    const showTimer = window.setTimeout(() => {
      setNotice(googleError);
      clearTimer = window.setTimeout(() => setNotice(""), 4500);
    }, 0);
    return () => {
      window.clearTimeout(showTimer);
      if (clearTimer !== undefined) window.clearTimeout(clearTimer);
    };
  }, [path]);
  const loadImage = (
    file: File | null,
    apply: (s: string) => void,
    coverOnly = false,
    refuse: (message: string) => void = flash,
  ) => {
    if (!file) return;
    if (coverOnly && !["image/png", "image/jpeg"].includes(file.type))
      return refuse("Choose a PNG or JPG cover image.");
    if (!file.type.startsWith("image/")) return refuse("Choose an image file.");
    if (file.size > 2 * 1024 * 1024) return refuse("Please select an image of at most 2 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      if (draftOwner.current !== account.id) return;
      apply(String(reader.result || ""));
      flash("Image attached successfully.");
    };
    reader.readAsDataURL(file);
  };
  const go = (url: string) => {
    setModal("");
    setMenu(false);
    setMobileNav(false);
    router.push(url);
  };
  const auth = () => {
    if (!account.loggedIn) {
      setModal("login");
      return false;
    }
    return true;
  };
  const detailId =
    path.split("/").find((segment) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(segment)) || "";
  const current = campaigns.find((c) => c.id === (detailId || selectedCampaign)) || emptyCampaign;
  const donationStep = donation.campaign === current.id ? donation.step : 0;
  const setDonationStep = (step: number) => setDonation({ campaign: current.id, step });
  const startDonation = (campaign: string) => {
    setDonation({ campaign, step: 0 });
    setPaymentMethod(defaultPaymentMethod);
  };
  // A deleted post is sent to administrators only while its reports are open; it is never shown in the forum.
  const post = posts.find(
    (p) => p.id === (detailId || selectedPost) && (p.status !== "Deleted" || path.startsWith("/admin/")),
  );
  const member = members.find((m) => m.id === detailId) || emptyMember;
  useEffect(() => {
    let active = true;
    if (!current.id || !/^\/campaigns\/[^/]+(?:\/progress)?$/.test(path)) return;
    api<{ items: { id: string; amount: string; createdAt: string; message: string | null; donorName: string }[] }>(
      "/campaigns/" + current.id + "/donors?pageSize=50",
    )
      .then((d) => {
        if (active) setDonorsFailed(false);
        if (active)
          setPublicDonations(
            d.items.map((x) => ({
              id: x.id,
              campaign: current.id,
              amount: Number(x.amount),
              date: x.createdAt,
              message: x.message || "",
              anonymous: x.donorName === "Anonymous",
              donorName: x.donorName,
            })),
          );
      })
      .catch((e) => {
        if (active) {
          setPublicDonations([]);
          setDonorsFailed(true);
        }
        console.error(e);
      });
    return () => {
      active = false;
    };
  }, [current.id, path]);
  const visibleCampaigns = useMemo(
    () =>
      campaigns
        .filter(
          (c) =>
            ["Approved", "Closed"].includes(c.status) &&
            (category === "All" || c.category === category) &&
            (c.title + " " + c.organizer).toLowerCase().includes(search.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "Most urgent"
            ? a.days - b.days
            : sort === "Most funded"
              ? b.raised - a.raised
              : a.title.localeCompare(b.title),
        ),
    [campaigns, search, category, sort],
  );
  const visiblePosts = posts.filter(
    (p) =>
      !p.hidden &&
      !p.moderationOnly &&
      (p.status === "Approved" || p.mine) &&
      (p.title + " " + p.body + " " + p.author).toLowerCase().includes(search.toLowerCase()),
  );
  const ownCampaigns = campaigns.filter((c) => c.ownerId === account.id);
  // A post can carry only an approved campaign of its author; the API checks the same rule.
  const linkableCampaigns = ownCampaigns.filter((c) => c.status === "Approved");
  const postCampaign = linkableCampaigns.some((c) => c.id === chosenCampaign) ? chosenCampaign : "";
  const close = () => setModal("");
  const hasRole = (r: string) => account.roles.includes(r) || account.role.toUpperCase() === r;
  const mutate = async (
    work: () => Promise<unknown>,
    done?: () => void,
    failed: (e: unknown) => void = (e) => flash(e instanceof Error ? e.message : "The request failed."),
  ) => {
    if (pendingRef.current) return false;
    pendingRef.current = true;
    setPending(true);
    try {
      await work();
      await refresh();
      done?.();
      return true;
    } catch (e) {
      failed(e);
      return false;
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };
  // Field messages of PA3 Table 6.2.1. The Terms checkbox of the prototype is not part of the Must release (control 5).
  const submitAuth = (signup: boolean) => {
    const errors: Record<string, string> = {};
    if (signup && (!authName.trim() || authName.trim().length > 100 || authName.includes("\u0000")))
      errors.name = "Enter your full name.";
    if (!authEmail.trim())
      errors.email = signup ? "Enter an email address like name@example.com." : "Enter your email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail.trim()) || authEmail.trim().length > 254)
      errors.email = "Enter an email address like name@example.com.";
    if (!authPass) errors.password = signup ? "Use at least 8 characters, including a number." : "Enter your password.";
    else if (signup && (authPass.length < 8 || !/\d/.test(authPass) || new TextEncoder().encode(authPass).length > 72))
      errors.password = "Use at least 8 characters, including a number.";
    if (signup && (!authConfirm || authConfirm !== authPass))
      errors.confirm = "The passwords do not match. Type the same password again.";
    const at = path + modal;
    setAuthFailure({ at, errors });
    if (Object.keys(errors).length) {
      flash(Object.values(errors).join(" "));
      return Promise.resolve(false);
    }
    let destination = "/campaigns";
    let restricted = false;
    return mutate(
      async () => {
        const result = await api<{ account: Account }>("/auth/" + (signup ? "register" : "login"), "POST", {
          name: authName,
          email: authEmail,
          password: authPass,
          confirmPassword: authConfirm,
          ...(signup ? { startSession: false } : {}),
        }).catch((e) => {
          if (e instanceof Error && e.message.startsWith("This email is already registered"))
            setAuthFailure({ at, errors: { email: e.message } });
          throw e;
        });
        if (signup) {
          destination = "/login";
          return;
        }
        const next = requestedPage();
        if (!next) return;
        const roles = result.account.roles;
        restricted =
          (next.startsWith("/admin/") && !roles.includes("ADMIN")) ||
          ((next === "/campaigns/create" || next === "/my-campaigns") && !roles.includes("ORGANIZER")) ||
          ((next === "/donations" || next.endsWith("/donate")) && !roles.includes("DONOR"));
        if (!restricted) destination = next;
      },
      () => {
        setAuthPass("");
        setAuthConfirm("");
        close();
        flash(
          signup
            ? "Account created. Log in to continue."
            : restricted
              ? "You do not have permission to access that page."
              : "Welcome to ImpactHub!",
        );
        go(destination);
      },
    );
  };
  const signInWithGoogle = () => {
    if (googleEnabled === false) return flash("Google sign-in is temporarily unavailable. Please try again later.");
    const url = new URL("/api/auth/google", window.location.origin);
    const next = requestedPage();
    if (next) url.searchParams.set("next", next);
    window.location.assign(url.toString());
  };
  const linkGoogle = () => {
    if (googleEnabled === false) return flash("Google sign-in is temporarily unavailable. Please try again later.");
    window.location.assign(new URL("/api/auth/google/link", window.location.origin).toString());
  };
  const logout = () =>
    mutate(
      () => api("/auth/logout", "POST", {}),
      () => {
        go("/campaigns");
        flash("Signed out.");
      },
    );
  const saveProfile = (name: string, email: string, bio: string) =>
    mutate(
      () => api("/auth/me", "PATCH", { name, email, bio }),
      () => {
        flash("Profile updated.");
        go("/profile");
      },
    );
  const addReaction = (id: string, type: "LIKE" | "LOVE" | "SUPPORT" = "SUPPORT") => {
    if (!auth()) return;
    const existing = posts.find((p) => p.id === id)?.myReaction;
    return mutate(() => api("/web/posts/" + id + "/reaction", "PUT", { type: existing === type ? null : type }));
  };
  const addComment = (id: string, body: string, parentId?: string) => {
    if (!auth()) return false;
    if (!body.trim() || [...body.trim()].length > 1000) {
      flash("Enter between 1 and 1,000 characters.");
      return false;
    }
    return mutate(
      () => api("/web/posts/" + id + "/comments", "POST", { body, parentId }),
      () => flash(parentId ? "Reply posted." : "Comment posted."),
    );
  };
  const reactToComment = (postId: string, commentId: string, type: Reaction | null) => {
    if (!auth()) return;
    return mutate(() => api("/web/posts/" + postId + "/comments/" + commentId + "/reaction", "PUT", { type }));
  };
  // UC-06: every search reads the posts again, so a failed search shows an error instead of old results (E2).
  const searchPosts = (q: string) =>
    refresh()
      .then(() =>
        go(
          "/community/search?q=" +
            encodeURIComponent(q) +
            (["Most comments", "Most reactions"].includes(sort) ? "&sort=" + encodeURIComponent(sort) : ""),
        ),
      )
      .catch(() => flash("The search could not be completed. Please try again."));
  // UC-07: the post is public at once; show the success message and the new post.
  const publish = () => {
    if (!auth()) return;
    let created = "";
    return mutate(
      async () => {
        created = (
          await api<{ id: string }>("/web/posts", "POST", {
            title: postTitle,
            body: postBody,
            image: postImage,
            campaignId: postCampaign,
          })
        ).id;
      },
      () => {
        clearDraft();
        flash("Story published.");
        go("/community/" + created);
      },
    );
  };
  const editPost = () =>
    mutate(
      () => api("/web/posts/" + selectedPost, "PATCH", { body: editBody }),
      () => {
        close();
        flash("Story updated.");
      },
    );
  const deletePost = () =>
    mutate(
      () => api("/web/posts/" + selectedPost, "DELETE"),
      () => {
        go("/community");
        flash("Post deleted.");
      },
    );
  const reportPost = () =>
    mutate(
      () => api("/web/posts/" + selectedPost + "/report", "POST", { reason: reportReason }),
      () => {
        close();
        setReportReason("");
        flash("Report sent. The administrators will review this post.");
      },
    );
  const moderatePost = (id: string, action: string) =>
    mutate(
      () => api("/web/posts/" + id + "/moderate", "POST", { action }),
      () => {
        flash("Moderation decision saved.");
        go("/admin/reports");
      },
    );
  const stateCode = (s: string) =>
    (
      ({
        Draft: "DRAFT",
        Pending: "PENDING_APPROVAL",
        Approved: "ACTIVE",
        Rejected: "REJECTED",
        Closed: "CLOSED",
      }) as Record<string, string>
    )[s];
  // Returns the errors at the fields when the form is refused, or the id of the campaign that now waits for approval (UC-10 step 10).
  const saveCampaign = async (state: "Draft" | "Pending"): Promise<{ errors?: FieldErrors; submitted?: string }> => {
    if (!auth()) return {};
    const existing = campaigns.find((c) => c.id === editingCampaign);
    const body = {
      title: campaignTitle,
      summary: campaignSummary,
      story: campaignStory,
      goal: campaignGoal.trim() ? Number(campaignGoal) : null,
      endDate: campaignEnd,
      category: campaignCategory,
      image: campaignImage,
      status: state,
      expectedStatus: existing ? stateCode(existing.status) : undefined,
    };
    let saved = { id: "", status: "" },
      errors: FieldErrors | undefined;
    const submitted = () => saved.status === "PENDING_APPROVAL";
    await mutate(
      async () => {
        saved = await api<{ id: string; status: string }>(
          "/web/campaigns" + (editingCampaign ? "/" + editingCampaign : ""),
          editingCampaign ? "PATCH" : "POST",
          body,
        );
      },
      () => {
        setEditingCampaign(null);
        setCampaignTitle("");
        setCampaignSummary("");
        setCampaignStory("");
        setCampaignImage("");
        setCampaignEnd("");
        if (submitted()) return;
        flash(["ACTIVE", "REJECTED"].includes(saved.status) ? "No changes were made." : "Campaign saved.");
        go("/my-campaigns");
      },
      (e) => {
        if (e instanceof ApiError && Object.keys(e.fields).length) {
          errors = e.fields;
          flash(e.general);
        } else flash(e instanceof Error ? e.message : "The request failed.");
      },
    );
    return errors ? { errors } : submitted() ? { submitted: saved.id } : {};
  };
  // Leaving an edit without saving drops it (UC-11 A2); otherwise Start a campaign would open the old campaign and overwrite it.
  useEffect(() => {
    if (path !== "/campaigns/create" || !editingCampaign) return;
    return () => {
      setEditingCampaign(null);
      setCampaignTitle("");
      setCampaignSummary("");
      setCampaignStory("");
      setCampaignImage("");
      setCampaignGoal("50000000");
      setCampaignEnd("");
      setCampaignCategory("Education");
    };
  }, [path, editingCampaign]);
  const openCampaignEdit = (c: Campaign) => {
    setEditingCampaign(c.id);
    setCampaignTitle(c.title);
    setCampaignSummary(c.summary);
    setCampaignStory(c.story);
    setCampaignGoal(c.goal ? String(c.goal) : "");
    setCampaignCategory(c.category);
    setCampaignImage(c.image || "");
    setCampaignEnd(c.endDate);
    go("/campaigns/create");
  };
  const closeCampaign = () =>
    mutate(
      () =>
        api("/web/campaigns/" + selectedCampaign + "/close", "POST", {
          expectedStatus: stateCode(campaigns.find((c) => c.id === selectedCampaign)?.status || ""),
        }),
      () => {
        close();
        flash("Campaign closed.");
      },
    );
  // UC-13 E1: the queue may be out of date, so the status is read again before the review page opens.
  const openReview = async (id: string) => {
    try {
      const data = await refresh();
      if (data.campaigns.find((c) => c.id === id)?.status !== "Pending")
        return flash("This campaign is no longer pending. The list has been refreshed.");
      // The filter stays in the address, so the list behind the review page keeps its rows.
      go("/admin/campaigns/" + id + window.location.search);
    } catch (e) {
      flash(e instanceof Error ? e.message : "The request failed.");
    }
  };
  // UC-14 E1: opening a report asks the server, which dismisses the open reports of a deleted post.
  const openReport = async (id: string) => {
    try {
      await api("/admin/reports/" + id);
    } catch (e) {
      await refresh().catch(() => {});
      if (!window.location.pathname.endsWith(id)) return;
      flash(e instanceof Error ? e.message : "The request failed.");
      go("/admin/reports");
    }
  };
  const reviewCampaign = (id: string, decision: "Approved" | "Rejected", reason: string) =>
    mutate(
      () => api("/web/campaigns/" + id + "/review", "POST", { decision, reason }),
      () => {
        flash("Campaign review recorded.");
        go("/admin/campaigns");
      },
    );
  const changeRole = () =>
    mutate(
      () => api("/users/" + selectedMember + "/role", "PATCH", { roles: role }),
      () => {
        close();
        flash("User roles updated.");
      },
    );
  const donate = () => {
    if (!auth() || !hasRole("DONOR")) {
      flash("A donor role is required.");
      return;
    }
    if (
      !Number.isSafeInteger(amount) ||
      amount < 10000 ||
      current.status !== "Approved" ||
      (paymentMethod === "sandbox" && amount > 9999999999)
    )
      return flash("Check the campaign and donation amount.");
    if (paymentMethod === "wallet" && amount > balance)
      return flash("Invalid amount or insufficient demo wallet balance.");
    const key = JSON.stringify([account.id, current.id, amount, donationMessage, anonymous, paymentMethod]);
    if (donationAttempt.current?.key !== key) donationAttempt.current = { key, id: crypto.randomUUID() };
    const id = donationAttempt.current.id,
      body = { donationId: id, amount: String(amount), message: donationMessage, isAnonymous: anonymous };
    // PA3 Table 6.2.5, control 6: without an answer the donation may be recorded, so the retry sends the same ID.
    if (paymentMethod === "wallet")
      return mutate(
        async () => {
          try {
            await api("/campaigns/" + current.id + "/donations", "POST", body);
          } catch (e) {
            // The balance is not read again here: after a recorded donation it could be too low for the retry.
            if (
              e instanceof TypeError ||
              (e instanceof Error && e.message.startsWith("API returned an invalid response"))
            )
              throw new Error("Donation result not yet confirmed. Retry to check the result.");
            await refresh().catch(() => {});
            throw e;
          }
        },
        () => {
          donationAttempt.current = null;
          setDonationStep(3);
          flash("Your demo contribution is recorded. Thank you!");
        },
      );
    return mutate(async () => {
      const gateway = await api<{ available: boolean }>("/donations/sandbox/settings");
      if (!gateway.available) throw new Error("VNPay simulator is offline. Start it and try again.");
      const result = await api<{ id: string; checkoutUrl: string | null }>(
        "/campaigns/" + current.id + "/sandbox-payments",
        "POST",
        body,
      ).catch((e) => {
        if (e instanceof TypeError) throw new Error("Checkout not confirmed. Retry with the same amount.");
        throw e;
      });
      if (!result.checkoutUrl) {
        donationAttempt.current = null;
        throw new Error("Checkout ended. Check your donation history before starting again.");
      }
      sessionStorage.setItem("impacthub-sandbox-id", result.id);
      window.location.assign(result.checkoutUrl);
    });
  };
  return {
    searchPosts,
    openReport,
    donorsFailed,
    search,
    category,
    sort,
    expanded,
    setSearch,
    setCategory,
    setSort,
    setExpanded,
    visibleCampaigns,
    path,
    setModal,
    tab,
    setTab,
    setSelectedCampaign,
    setDonationStep,
    startDonation,
    go,
    auth,
    current,
    balance,
    amount,
    setAmount,
    donationStep,
    paymentMethod,
    setPaymentMethod,
    donationMessage,
    setDonationMessage,
    anonymous,
    setAnonymous,
    flash,
    donate,
    account,
    visiblePosts,
    editBody,
    setEditBody,
    postTitle,
    setPostTitle,
    postBody,
    setPostBody,
    postImage,
    setPostImage,
    linkableCampaigns,
    postCampaign,
    setPostCampaign,
    loadImage,
    publish,
    setSelectedPost,
    reactToComment,
    post,
    addReaction,
    addComment,
    authName,
    setAuthName,
    authEmail,
    setAuthEmail,
    authPass,
    setAuthPass,
    authConfirm,
    setAuthConfirm,
    authErrors: authFailure.at === path + modal ? authFailure.errors : {},
    campaigns,
    donations,
    campaignImage,
    setCampaignImage,
    campaignTitle,
    setCampaignTitle,
    campaignSummary,
    setCampaignSummary,
    campaignStory,
    setCampaignStory,
    campaignGoal,
    setCampaignGoal,
    campaignEnd,
    setCampaignEnd,
    campaignCategory,
    setCampaignCategory,
    editingCampaign,
    saveCampaign,
    status,
    setStatus,
    setEditingCampaign,
    ownCampaigns,
    openCampaignEdit,
    decision,
    setDecision,
    reason,
    setReason,
    posts,
    reportReasons,
    members,
    setRole,
    setSelectedMember,
    role,
    member,
    modal,
    notice,
    setNotice,
    menu,
    setMenu,
    mobileNav,
    setMobileNav,
    selectedCampaign,
    selectedPost,
    selectedMember,
    reportReason,
    setReportReason,
    authScreen,
    adminScreen,
    close,
    ready,
    loadError,
    refresh,
    pending,
    hasRole,
    submitAuth,
    googleEnabled,
    googleLinked,
    signInWithGoogle,
    linkGoogle,
    logout,
    saveProfile,
    editPost,
    deletePost,
    reportPost,
    moderatePost,
    openReview,
    reviewCampaign,
    closeCampaign,
    changeRole,
    publicDonations: publicDonations.filter((d) => d.campaign === current.id),
  };
}
export type ImpactState = ReturnType<typeof useImpactController>;
