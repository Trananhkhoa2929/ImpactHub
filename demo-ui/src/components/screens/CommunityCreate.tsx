'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Btn, Panel, Textarea } from '@/components/ui/Primitives';
import { useImpact } from '@/components/state/context';
import { errorText } from '@/components/state/forum';
import { ApiError, getToken } from '@/lib/api';
import { forum } from '@/lib/forum';

export default function CommunityCreate() {
  const { go, setModal, flash } = useImpact();
  const [content, setContent] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ file: File; data: string } | null>(null);
  const reader = useRef<FileReader | null>(null);

  function selectImage(file: File | null) {
    reader.current?.abort();
    setImage(file);
    setPreview(null);
    if (!file || !['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) return;
    const next = new FileReader();
    reader.current = next;
    next.onload = () => setPreview({ file, data: String(next.result) });
    next.readAsDataURL(file);
  }

  async function publish() {
    if (busy) return;
    if (!getToken()) return setModal('login');
    setError('');
    setFields({});
    if (![...content.trim()].length || [...content.trim()].length > 5000) {
      return setFields({ content: 'Write between 1 and 5,000 characters.' });
    }
    if (image && (!['image/png', 'image/jpeg'].includes(image.type) || image.size > 2 * 1024 * 1024)) {
      return setFields({ image: 'Choose a PNG or JPEG image up to 2 MB.' });
    }
    setBusy(true);
    try {
      const post = await forum.publish(content, image);
      go('/community/' + post.id);
      flash('Post published.');
    } catch (failure) {
      if (failure instanceof ApiError) {
        setFields(failure.fields);
        if (failure.status === 401) setModal('login');
      }
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Link className="textlink" href="/community">Back to forum</Link>
    <div className="page-heading"><h1>Create a post</h1></div>
    <Panel className="form-panel">
      <Textarea label="Post content" value={content} onChange={setContent} rows={10} error={fields.content} />
      <p className="small muted">{[...content.trim()].length}/5,000 characters</p>
      <label className="field"><span>Image (optional)</span>
        <input type="file" accept="image/png,image/jpeg" disabled={busy}
          aria-invalid={!!fields.image} onChange={event => selectImage(event.target.files?.[0] ?? null)} />
        <small>One PNG or JPEG image, up to 2 MB.</small>
      </label>
      {image && preview?.file === image && <Image className="upload-preview" src={preview.data} alt="Post image preview" width={480} height={270} unoptimized />}
      {fields.image && <p role="alert">{fields.image}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="flex"><Btn disabled={busy} onClick={publish}>{busy ? 'Publishing…' : 'Publish post'}</Btn>
        <Btn kind="outline" disabled={busy} onClick={() => go('/community')}>Cancel</Btn></div>
    </Panel>
  </>;
}
