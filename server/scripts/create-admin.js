import bcrypt from 'bcryptjs';
import { openDatabase, migrate, one, audit } from '../src/db.js';
import { text, email, password } from '../src/validation.js';

let db;
try {
  const name=text(process.env.ADMIN_NAME||'ImpactHub Administrator','Admin name',100);
  const mail=email(process.env.ADMIN_EMAIL);
  const pass=password(process.env.ADMIN_PASSWORD);
  db=await openDatabase();
  await migrate(db);
  const hash=await bcrypt.hash(pass,12);
  await db.transaction(async tx=>{
    if(await one(tx,'SELECT id FROM users WHERE email=$1',[mail]))throw new Error('This email already exists. Use the Admin user management screen for role changes.');
    const user=await one(tx,"INSERT INTO users(name,email,password_hash,role) VALUES ($1,$2,$3,'Admin') RETURNING id",[name,mail,hash]);
    await audit(tx,user.id,'bootstrap_admin','user',user.id);
  });
  console.log('Administrator created: '+mail);
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
} finally {await db?.close()}
