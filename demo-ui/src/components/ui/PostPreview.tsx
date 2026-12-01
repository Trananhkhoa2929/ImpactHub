"use client";
import * as Dialog from "@radix-ui/react-dialog";
import {useRouter} from "next/navigation";
import {X} from "lucide-react";
export function PostPreview({children}:{children:React.ReactNode}){const router=useRouter();return <Dialog.Root open onOpenChange={open=>{if(!open)router.back()}}><Dialog.Portal><Dialog.Overlay className="modal-overlay"/><Dialog.Content className="modal post-preview-dialog"><Dialog.Title className="sr-only">Community post</Dialog.Title><Dialog.Description className="sr-only">Read the post, react and join the discussion.</Dialog.Description><Dialog.Close asChild><button className="modal-close" aria-label="Close post preview"><X size={20}/></button></Dialog.Close>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>}
