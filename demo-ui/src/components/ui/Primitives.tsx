export function Btn({children,onClick,kind='primary',disabled=false}:{children:React.ReactNode;onClick?:()=>void;kind?:'primary'|'outline'|'ghost'|'danger';disabled?:boolean}){return <button type="button" className={'btn btn-'+kind} onClick={onClick} disabled={disabled}>{children}</button>}

export function Panel({children,className=''}:{children:React.ReactNode;className?:string}){return <section className={'panel '+className}>{children}</section>}

export function Field({label,value,onChange,type='text',placeholder='',hint=''}:{label:string;value:string;onChange:(s:string)=>void;type?:string;placeholder?:string;hint?:string}){return <label className="field"><span>{label}</span><input aria-label={label} type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>{hint&&<small>{hint}</small>}</label>}

export function Textarea({label,value,onChange,rows=5,placeholder=''}:{label:string;value:string;onChange:(s:string)=>void;rows?:number;placeholder?:string}){return <label className="field"><span>{label}</span><textarea aria-label={label} rows={rows} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label>}
