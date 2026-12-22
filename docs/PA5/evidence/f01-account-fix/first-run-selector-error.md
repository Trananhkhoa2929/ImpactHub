# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: account.spec.ts >> TC-F01-09 empty password requests missing information without a session
- Location: e2e\account.spec.ts:114:1

# Error details

```
Error: expect(locator).toHaveText(expected) failed

Locator: getByRole('alert')
Expected: "Enter your password."
Error: strict mode violation: getByRole('alert') resolved to 2 elements:
    1) <small role="alert" id="_r_1_-error" class="rb-error">Enter your password.</small> aka locator('[id="_r_1_-error"]')
    2) <div role="alert" aria-live="assertive" id="__next-route-announcer__"></div> aka locator('[id="__next-route-announcer__"]')

Call log:
  - Expect "toHaveText" getByRole('alert') with timeout 10000ms
  - waiting for getByRole('alert')

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - banner [ref=e3]:
      - link "ImpactHub home" [ref=e4] [cursor=pointer]:
        - /url: /
        - text: ImpactHub
      - link "Back to site" [ref=e8] [cursor=pointer]:
        - /url: /campaigns
    - main [ref=e11]:
      - generic [ref=e12]:
        - complementary [ref=e13]:
          - heading "Give with purpose." [level=2] [ref=e14]
        - generic [ref=e51]:
          - heading "Welcome back." [level=1] [ref=e52]
          - paragraph [ref=e53]: Log in to continue your impact journey.
          - generic [ref=e54]:
            - generic [ref=e55]: Email address
            - textbox "Email address" [ref=e56]: 5f7ac506-b804-49bd-9030-527939857bcf@impacthub.test
          - generic [ref=e57]:
            - generic [ref=e58]: Password
            - textbox "Password" [invalid] [ref=e59]
            - alert [ref=e60]: Enter your password.
          - button "Log in" [active] [ref=e61] [cursor=pointer]
          - generic [ref=e62]: or
          - button "Sign in with Google" [ref=e64] [cursor=pointer]
          - link "New here? Create an account" [ref=e70] [cursor=pointer]:
            - /url: /register
          - generic [ref=e71]: Student demo only. Use test credentials, not a real password.
    - status [ref=e72]:
      - text: Enter your password.
      - button "Dismiss message" [ref=e75] [cursor=pointer]
  - alert [ref=e79]
```

# Test source

```ts
  19  | test('TC-F01-01 register form creates account then returns to login without session',async({page})=>{
  20  |   await page.goto('/register');
  21  |   const email=randomUUID()+'@impacthub.test';
  22  |   await page.getByLabel('Your name',{exact:true}).fill('PA5 Account');
  23  |   await page.getByLabel('Email address',{exact:true}).fill(email);
  24  |   await page.getByLabel(/^Password/).fill(password);
  25  |   await page.getByLabel('Confirm password',{exact:true}).fill(password);
  26  |   await expect(page.getByRole('checkbox')).not.toBeChecked();
  27  |   await page.getByRole('button',{name:'Create account',exact:true}).click();
  28  |   await expect(page).toHaveURL(/\/login$/);
  29  |   expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
  30  |   await login(page,email);
  31  |   const account=(await (await page.request.get('/api/auth/me')).json()).account;
  32  |   expect(account.email).toBe(email);
  33  |   expect(account.roles.sort()).toEqual(['DONOR','ORGANIZER']);
  34  | });
  35  | test('TC-F01-11 login from a permitted protected profile returns to profile',async({page,request})=>{
  36  |   const account=await fixture(request);
  37  |   await page.goto('/profile');
  38  |   await expect(page.getByText('Sign in to continue.',{exact:true})).toBeVisible();
  39  |   await page.getByRole('main').getByRole('link',{name:'Log in',exact:true}).click();
  40  |   await page.getByLabel('Email address',{exact:true}).fill(account.email);
  41  |   await page.getByLabel('Password',{exact:true}).fill(password);
  42  |   await page.getByRole('button',{name:'Log in',exact:true}).click();
  43  |   await expect(page).toHaveURL(/\/profile$/);
  44  |   await expect(page.getByRole('heading',{name:'Hi, '+account.name+'.'})).toBeVisible();
  45  | });
  46  | test('TC-F01-12 unauthorized account cannot open admin workspace',async({page,request})=>{
  47  |   const account=await fixture(request);await login(page,account.email);
  48  |   await page.goto('/admin/users');
  49  |   await expect(page.getByText('Administrator access required.',{exact:true})).toBeVisible();
  50  |   expect((await page.request.get('/api/users')).status()).toBe(403);
  51  | });
  52  | test('TC-F01-13 and TC-F01-16 update and cancel profile form',async({page,request})=>{
  53  |   const account=await fixture(request);await login(page,account.email);
  54  |   await page.goto('/profile/edit');
  55  |   await page.getByLabel('Full name',{exact:true}).fill('Updated Account');
  56  |   await page.getByRole('textbox',{name:'Short bio',exact:true}).fill('Updated biography');
  57  |   await page.getByRole('button',{name:'Save changes',exact:true}).click();
  58  |   await expect(page).toHaveURL(/\/profile$/);
  59  |   await expect(page.getByRole('heading',{name:'Hi, Updated Account.'})).toBeVisible();
  60  |   await page.getByRole('link',{name:'Edit profile',exact:true}).click();
  61  |   await page.getByLabel('Full name',{exact:true}).fill('Cancelled name');
  62  |   await page.getByRole('textbox',{name:'Short bio',exact:true}).fill('Cancelled biography');
  63  |   await page.getByRole('link',{name:'Cancel',exact:true}).click();
  64  |   await expect(page).toHaveURL(/\/profile$/);
  65  |   const me=(await (await page.request.get('/api/auth/me')).json()).account;
  66  |   expect(me.name).toBe('Updated Account');
  67  |   expect(me.bio).toBe('Updated biography');
  68  | });
  69  | test('TC-F01-29 501 character bio is not saved',async({page,request})=>{
  70  |   const account=await fixture(request);await login(page,account.email);
  71  |   await page.goto('/profile/edit');
  72  |   await page.getByRole('textbox',{name:'Short bio',exact:true}).fill('x'.repeat(501));
  73  |   const response=page.waitForResponse(r=>r.url().endsWith('/api/auth/me')&&r.request().method()==='PATCH');
  74  |   await page.getByRole('button',{name:'Save changes',exact:true}).click();
  75  |   expect((await response).status()).toBe(400);
  76  |   await expect(page.getByRole('status')).toContainText('max 500 characters');
  77  |   await expect(page).toHaveURL(/\/profile\/edit$/);
  78  |   expect((await (await page.request.get('/api/auth/me')).json()).account.bio).toBe('');
  79  | });
  80  | test('TC-F01-23 admin views user detail and cancels, roles are unchanged',async({page,request})=>{
  81  |   const account=await fixture(request);await login(page,bootstrapAdmin.email);
  82  |   await page.goto('/admin/users');
  83  |   await page.getByLabel('Search by name or email').fill(account.email);
  84  |   await page.getByRole('row').filter({hasText:account.email}).getByRole('link',{name:'Manage',exact:true}).click();
  85  |   await expect(page.getByRole('heading',{name:'Account detail'})).toBeVisible();
  86  |   await expect(page.getByRole('button',{name:'Admin',exact:true})).toHaveAttribute('aria-pressed','false');
  87  |   await page.getByRole('link',{name:'Cancel',exact:true}).click();
  88  |   await expect(page).toHaveURL(/\/admin\/users$/);
  89  |   const users=(await (await page.request.get('/api/users')).json()).members;
  90  |   expect(users.find((u:{id:string})=>u.id===account.id).roles.sort()).toEqual(['DONOR','ORGANIZER']);
  91  | });
  92  | test('TC-F01-33 logout returns to guest and protected profile requires login',async({page,request})=>{
  93  |   const account=await fixture(request);await login(page,account.email);
  94  |   await page.getByRole('button',{name:'Account menu'}).click();
  95  |   await page.getByRole('button',{name:'Sign out',exact:true}).click();
  96  |   await expect(page.getByRole('link',{name:'Log in',exact:true})).toBeVisible();
  97  |   await page.goto('/profile');
  98  |   await expect(page.getByText('Sign in to continue.',{exact:true})).toBeVisible();
  99  |   expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
  100 | });
  101 | 
  102 | test('TC-F01-02/04/05/27/28 registration validates fields without creating a session',async({page})=>{
  103 |   await page.goto('/register');
  104 |   const values = {'Your name':'PA5 Account','Email address':randomUUID()+'@impacthub.test','Password':password,'Confirm password':password};
  105 |   const partitions = [['Your name',''],['Your name','x'.repeat(101)],['Email address',''],['Password',''],['Password','Aa12345'],['Password','abcdefgh'],['Confirm password',''],['Confirm password','Mismatch1']];
  106 |   for(const [field,invalid] of partitions){
  107 |     for(const [label,value] of Object.entries(values))await page.getByLabel(label,{exact:true}).fill(label===field?invalid:value);
  108 |     await page.getByRole('button',{name:'Create account',exact:true}).click();
  109 |     await expect(page.getByLabel(field,{exact:true})).toHaveAttribute('aria-invalid','true');
  110 |     await expect(page).toHaveURL(/\/register$/);
  111 |     expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
  112 |   }
  113 | });
  114 | test('TC-F01-09 empty password requests missing information without a session',async({page,request})=>{
  115 |   const account=await fixture(request); await page.goto('/login');
  116 |   await page.getByLabel('Email address',{exact:true}).fill(account.email);
  117 |   await page.getByRole('button',{name:'Log in',exact:true}).click();
  118 |   await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('aria-invalid','true');
> 119 |   await expect(page.getByRole('alert')).toHaveText('Enter your password.');
      |                                         ^ Error: expect(locator).toHaveText(expected) failed
  120 |   expect((await (await page.request.get('/api/auth/me')).json()).account).toBeNull();
  121 | });
```