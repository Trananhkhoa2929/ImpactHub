import { randomUUID } from 'node:crypto';
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import { bootstrapAdmin } from './support/accounts';

const password = 'BrowserTest2026';
async function fixture(request: APIRequestContext) {
  const data = { name: 'Account ' + randomUUID().slice(0,8), email: randomUUID()+'@impacthub.test', password, confirmPassword: password, terms: true };
  const response=await request.post('/api/auth/register',{data});
  expect(response.status()).toBe(201);
  return {...data,id:(await response.json()).account.id};
}
async function login(page:Page,email:string) {
  await page.goto('/login');
  await page.getByLabel('Email address',{exact:true}).fill(email);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Log in',exact:true}).click();
  await expect(page.getByRole('button',{name:'Account menu'})).toBeVisible();
}
test('TC-F01-01 register form creates account then returns to login without session',async({page})=>{
  await page.goto('/register');
  const email=randomUUID()+'@impacthub.test';
  await page.getByLabel('Your name',{exact:true}).fill('PA5 Account');
  await page.getByLabel('Email address',{exact:true}).fill(email);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByLabel('Confirm password',{exact:true}).fill(password);
  await expect(page.getByRole('checkbox')).toHaveCount(0); // PA3 Table 6.2.1, control 5
  await page.getByRole('button',{name:'Create account',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
  await login(page,email);
  // Read in the browser: page.request may reuse a connection that the web server has just closed (idle for 5 s) and then fails with ECONNRESET.
  const {account}=await page.evaluate(async()=>(await fetch('/api/auth/me')).json());
  expect(account.email).toBe(email);
  expect(account.roles.sort()).toEqual(['DONOR','ORGANIZER']);
});
test('TC-F01-11 login from a permitted protected profile returns to profile',async({page,request})=>{
  const account=await fixture(request);
  await page.goto('/profile');
  await expect(page.getByText('Sign in to continue.',{exact:true})).toBeVisible();
  await page.getByRole('main').getByRole('link',{name:'Log in',exact:true}).click();
  await page.getByLabel('Email address',{exact:true}).fill(account.email);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Log in',exact:true}).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading',{name:'Hi, '+account.name+'.'})).toBeVisible();
});
test('TC-F01-12 unauthorized account cannot open admin workspace',async({page,request})=>{
  const account=await fixture(request);await login(page,account.email);
  await page.goto('/admin/users');
  await expect(page.getByText('Administrator access required.',{exact:true})).toBeVisible();
  expect((await page.request.get('/api/users')).status()).toBe(403);
});
test('TC-F01-13 and TC-F01-16 update and cancel profile form',async({page,request})=>{
  const account=await fixture(request);await login(page,account.email);
  await page.goto('/profile/edit');
  await page.getByLabel('Full name',{exact:true}).fill('Updated Account');
  await page.getByRole('textbox',{name:'Short bio',exact:true}).fill('Updated biography');
  await page.getByRole('button',{name:'Save changes',exact:true}).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading',{name:'Hi, Updated Account.'})).toBeVisible();
  await page.getByRole('link',{name:'Edit profile',exact:true}).click();
  await page.getByLabel('Full name',{exact:true}).fill('Cancelled name');
  await page.getByRole('textbox',{name:'Short bio',exact:true}).fill('Cancelled biography');
  await page.getByRole('link',{name:'Cancel',exact:true}).click();
  await expect(page).toHaveURL(/\/profile$/);
  const me=(await (await page.request.get('/api/auth/me')).json()).account;
  expect(me.name).toBe('Updated Account');
  expect(me.bio).toBe('Updated biography');
});
test('TC-F01-29 501 character bio is not saved',async({page,request})=>{
  const account=await fixture(request);await login(page,account.email);
  await page.goto('/profile/edit');
  await page.getByRole('textbox',{name:'Short bio',exact:true}).fill('x'.repeat(501));
  const response=page.waitForResponse(r=>r.url().endsWith('/api/auth/me')&&r.request().method()==='PATCH');
  await page.getByRole('button',{name:'Save changes',exact:true}).click();
  expect((await response).status()).toBe(400);
  await expect(page.getByRole('status')).toContainText('max 500 characters');
  await expect(page).toHaveURL(/\/profile\/edit$/);
  expect((await (await page.request.get('/api/auth/me')).json()).account.bio).toBe('');
});
test('TC-F01-23 admin views user detail and cancels, roles are unchanged',async({page,request})=>{
  const account=await fixture(request);await login(page,bootstrapAdmin.email);
  await page.goto('/admin/users');
  await page.getByLabel('Search by name or email').fill(account.email);
  await page.getByRole('row').filter({hasText:account.email}).getByRole('link',{name:'Manage',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Account detail'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Admin',exact:true})).toHaveAttribute('aria-pressed','false');
  await page.getByRole('link',{name:'Cancel',exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
  const users=(await (await page.request.get('/api/users')).json()).members;
  expect(users.find((u:{id:string})=>u.id===account.id).roles.sort()).toEqual(['DONOR','ORGANIZER']);
});
test('TC-F01-33 logout returns to guest and protected profile requires login',async({page,request})=>{
  const account=await fixture(request);await login(page,account.email);
  await page.getByRole('button',{name:'Account menu'}).click();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page.getByRole('link',{name:'Log in',exact:true})).toBeVisible();
  await page.goto('/profile');
  await expect(page.getByText('Sign in to continue.',{exact:true})).toBeVisible();
  expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
});

test('TC-F01-02/04/05/27/28 registration validates fields without creating a session',async({page})=>{
  await page.goto('/register');
  const values = {'Your name':'PA5 Account','Email address':randomUUID()+'@impacthub.test','Password':password,'Confirm password':password};
  const partitions = [['Your name',''],['Your name','x'.repeat(101)],['Email address',''],['Password',''],['Password','Aa12345'],['Password','abcdefgh'],['Confirm password',''],['Confirm password','Mismatch1']];
  for(const [field,invalid] of partitions){
    for(const [label,value] of Object.entries(values))await page.getByLabel(label,{exact:true}).fill(label===field?invalid:value);
    await page.getByRole('button',{name:'Create account',exact:true}).click();
    await expect(page.getByLabel(field,{exact:true})).toHaveAttribute('aria-invalid','true');
    await expect(page).toHaveURL(/\/register$/);
    expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
  }
});
test('TC-F01-09 empty password requests missing information without a session',async({page,request})=>{
  const account=await fixture(request); await page.goto('/login');
  await page.getByLabel('Email address',{exact:true}).fill(account.email);
  await page.getByRole('button',{name:'Log in',exact:true}).click();
  await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('aria-invalid','true');
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Enter your password.');
  expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
});