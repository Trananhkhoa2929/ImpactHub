"use client";
import Image from 'next/image';
import {Btn,Panel,Field,Textarea} from '@/components/ui/Primitives';
import {useImpact} from "@/components/state/context";
export default function CommunityCreate(){
const {postTitle,setPostTitle,postBody,setPostBody,postImage,setPostImage,loadImage,go,publish}=useImpact();
return <><button className="textlink" onClick={()=>go('/community')}>← Back to forum</button><div className="page-heading"><h1>Share your story.</h1><p>Share practical experiences, ideas and stories with the ImpactHub community.</p></div><Panel className="form-panel"><h3>What would you like to share?</h3><Field label="Post title (optional)" value={postTitle} onChange={setPostTitle} placeholder="A short title for your post"/><Textarea label="Post content (required)" value={postBody} onChange={setPostBody} rows={10} placeholder="Share your story with the community..."/><p className="muted small">Your post will be public and subject to moderation. {postBody.length}/5000 characters</p><label className="field"><span>Image (optional)</span><input type="file" accept="image/*" onChange={e=>loadImage(e.target.files?.[0]||null,setPostImage)}/><small>Include an image with your story, or continue with a text-only post.</small></label>{postImage&&<Image className="upload-preview" src={postImage} alt="Preview of forum post image" width={480} height={270} unoptimized/>}<div className="flex"><Btn onClick={publish}>Share with the community</Btn><Btn kind="outline" onClick={()=>go('/community')}>Cancel</Btn></div></Panel></>;
}
