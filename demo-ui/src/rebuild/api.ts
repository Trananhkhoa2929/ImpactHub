export async function api<T=unknown>(path:string,method='GET',body?:unknown):Promise<T>{
 const response=await fetch('/api'+path,{method,credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 const text=await response.text();
 let result;
 try{result=text?JSON.parse(text):null}catch{throw new Error('API returned an invalid response. Check the backend connection.')}
 if(!response.ok)throw new Error(result?.message||('Request failed ('+response.status+')'));
 return result as T;
}
