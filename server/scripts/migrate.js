import {openDatabase,migrate} from '../src/db.js';
const db=await openDatabase();
try{await migrate(db);console.log('Migrations are up to date.');}finally{await db.close();}
