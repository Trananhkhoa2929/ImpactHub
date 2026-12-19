import jwt from 'jsonwebtoken';
import {randomUUID} from 'node:crypto';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export class TokenService {
  constructor({secret,expiresIn,db}){Object.assign(this,{secret,expiresIn,db});}
  async issue(user,sessionId){
    const sid=sessionId||randomUUID();
    if(!sessionId)await this.db.query("INSERT INTO sessions(id,user_id,expires_at) VALUES ($1,$2,now()+interval '2 hours')",[sid,user.id]);
    return jwt.sign({sub:user.id,sid},this.secret,{algorithm:'HS256',expiresIn:this.expiresIn,audience:'impacthub-api',issuer:'impacthub'});
  }
  async verify(token){
    const claims=jwt.verify(token,this.secret,{algorithms:['HS256'],audience:'impacthub-api',issuer:'impacthub'});
    if(typeof claims!=='object'||!uuid.test(claims.sub||'')||!uuid.test(claims.sid||''))throw new Error('Invalid session');
    const {rows}=await this.db.query('SELECT id FROM sessions WHERE id=$1 AND user_id=$2 AND expires_at>now()',[claims.sid,claims.sub]);
    if(!rows.length)throw new Error('Session ended');
    return {userId:claims.sub,sessionId:claims.sid};
  }
}
