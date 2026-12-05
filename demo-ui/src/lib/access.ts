// Role-based access of the Web App screens (BR-01, BR-16, FR-01.4). The API checks the same roles again
// (AuthMiddleware.requireRole); hiding a screen here is not the security boundary, it keeps each role on its own screens.
export type Role='DONOR'|'ORGANIZER'|'VOLUNTEER'|'ADMIN';
export type Need='LOGIN'|Role;

/** The role a route needs, or null for a public route. */
export function routeNeed(path:string):Need|null{
  if(path==='/admin'||path.startsWith('/admin/'))return 'ADMIN'; // UC-12 to UC-15: administrators only (BR-04)
  if(path==='/my-campaigns'||path==='/campaigns/create')return 'ORGANIZER'; // UC-10, UC-11 (BR-18)
  if(path==='/donations'||/^\/campaigns\/[^/]+\/donate$/.test(path))return 'DONOR'; // UC-16, UC-18 (FR-05.1, FR-05.3)
  if(path==='/profile'||path.startsWith('/profile/')||path==='/community/create')return 'LOGIN'; // BR-16
  return null;
}

export function allowed(need:Need|null,loggedIn:boolean,roles:string[]){
  if(!need)return true;
  if(!loggedIn)return false;
  return need==='LOGIN'||roles.includes(need);
}

export const ROLE_LABEL:Record<Role,string>={DONOR:'Donor',ORGANIZER:'Organizer',VOLUNTEER:'Volunteer',ADMIN:'Administrator'};

/** Expiry of a JWT (seconds since epoch), read without verifying it; the API verifies the signature. */
export function tokenExpired(token:string|null){
  if(!token)return true;
  try{const payload=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return typeof payload.exp!=='number'||payload.exp*1000<=Date.now()}
  catch{return true}
}
