"use client";
import {Search} from 'lucide-react';
import {Btn,Panel} from '@/components/ui/Primitives';
import {avatar} from '@/lib/presentation';
import {useImpact} from "@/components/state/context";
export default function UsersList(){
const {members,search,status,setSearch,setStatus,setRole,go}=useImpact();
return <><div className="breadcrumb">Admin dashboard / User management</div><div className="page-heading"><h1>Manage community access</h1><p>View user accounts and manage the roles assigned to each user.</p></div><Panel><div className="filter-row"><label className="searchbox"><Search size={18}/><input placeholder="Search by name or email" value={search} onChange={e=>setSearch(e.target.value)}/></label><select value={status} onChange={e=>setStatus(e.target.value)}><option value="All">All roles</option><option>Admin</option><option>Organizer</option><option>Donor</option></select></div><div className="table-wrap"><table><thead><tr><th>User</th><th>Email</th><th>Roles</th><th>Action</th></tr></thead><tbody>{members.filter(m=>(status==='All'||m.role===status)&&(m.name+' '+m.email).toLowerCase().includes(search.toLowerCase())).map(m=><tr key={m.id}><td><div className="author"><span className="avatar">{avatar(m.name)}</span><strong>{m.name}</strong></div></td><td data-label="Email">{m.email}</td><td data-label="Role"><span className="pill">{m.role}</span></td><td><Btn kind="ghost" onClick={()=>{setRole(m.role);go('/admin/users/'+m.id)}}>Manage</Btn></td></tr>)}</tbody></table></div><p className="muted small">Showing {members.filter(m=>(status==="All"||m.role===status)&&(m.name+" "+m.email).toLowerCase().includes(search.toLowerCase())).length} of {members.length} demo user accounts</p></Panel></>;
}
