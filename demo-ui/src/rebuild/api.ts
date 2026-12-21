export async function api<T=unknown>(path:string,method='GET',body?:unknown):Promise<T>{
 const response=await fetch('/api'+path,{method,credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 const text=await response.text();
 let result;
 try{result=text?JSON.parse(text):null}catch{throw new Error('API returned an invalid response. Check the backend connection.')}
 if(!response.ok){
  // Prefer the field messages: the general message does not say which field is wrong.
  const fields=Object.values(result?.fields||{}).join(' ');
  throw new Error(fields||result?.message||('Request failed ('+response.status+')'));
 }
 return result as T;
}
