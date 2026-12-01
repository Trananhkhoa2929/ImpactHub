"use client";
import * as Dialog from "@radix-ui/react-dialog";
import {useRouter} from "next/navigation";
import {X} from "lucide-react";
export function ReviewSheet({title,children}:{title:string;children:React.ReactNode}){
 const router=useRouter();
 return <Dialog.Root open onOpenChange={open=>{if(!open)router.back()}}><Dialog.Portal><Dialog.Overlay className="modal-overlay"/><Dialog.Content className="review-sheet"><div className="sheet-handle" aria-hidden="true"/><Dialog.Title className="sr-only">{title}</Dialog.Title><Dialog.Description className="sr-only">Review the information and complete the action without leaving the queue.</Dialog.Description><Dialog.Close asChild><button type="button" className="modal-close" aria-label="Close review sheet"><X size={20}/></button></Dialog.Close>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>
}
