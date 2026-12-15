# RideGuide lead capture (Google Apps Script)

The contact form on `/rideguide` sends each enquiry to a Google Apps Script web app, which adds it as a row in a Google Sheet and, if you want, emails the team.

## One-time setup

1. **Create the Sheet.** In Google Drive, make a new Google Sheet, for example *SCOOTY website leads*. Use the Google account that should own the leads.
2. **Add the script.** In the Sheet, open **Extensions → Apps Script**. Delete the sample code, paste in the whole of [`rideguide-leads.gs`](./rideguide-leads.gs), and save.
3. **Choose who gets emailed (optional).** Near the top of the script, set `NOTIFY_EMAIL`, for example `'tech@ridescooty.com'`. Leave it as `''` to only record leads in the Sheet.
4. **Authorize.** In the function menu above the editor, choose `setup` and click **Run**. Approve the permissions prompt. This also creates the *RideGuide leads* tab with its header row.
5. **Deploy.** Click **Deploy → New deployment**, choose the type **Web app**, and set:
   - **Execute as:** Me
   - **Who has access:** Anyone

   Click **Deploy** and copy the **Web app URL**. It ends in `/exec`.
6. **Point the website at it.** Put the URL in an environment variable named `VITE_RIDEGUIDE_FORM_URL`:
   - for local development, in a `.env.local` file in the project root (it's git-ignored):
     ```
     VITE_RIDEGUIDE_FORM_URL=https://script.google.com/macros/s/XXXXXXXX/exec
     ```
   - for the live site, in your hosting provider's environment variables.

   Vite reads it when the site is **built**, so restart `npm run dev` or redeploy the site after setting it.
7. **Test it.** Open the `/exec` URL in a browser. You should see `{"ok":true,"service":"scooty-rideguide-leads"}`. Then send the form on `/rideguide` and check that a row appears in the Sheet.

## Changing the script later

Edit and save the script, then go to **Deploy → Manage deployments**, click the pencil on the existing deployment, set **Version** to *New version*, and click **Deploy**. The URL stays the same, so the website needs no change. (A brand-new deployment would get a new URL.)

## How it works

- The site sends a form-encoded `POST`. That keeps it a "simple" request, so the browser skips the CORS preflight that Apps Script can't answer.
- Required fields are checked again on the server: name, organization and a valid email.
- A hidden `website` field catches bots. A filled-in one is answered as a success but not stored.
- Repeat sends from the same email within 60 seconds are treated as one, to absorb double clicks.
- At most 30 leads are accepted per hour (`MAX_LEADS_PER_HOUR`), because the web app URL is public and anyone can post to it. Past that, the script answers `busy` and the form offers its email fallback.
- Line breaks are removed from every field except the message, so none can reach the notification email's subject.
- Values that start with `=`, `+`, `-` or `@` get a leading apostrophe, so the Sheet stores them as text and never runs them as formulas.
- Each row also records the page, the referrer and any `utm_*` campaign parameters, so you can see which links bring leads.

If the URL isn't set or the request fails, the form tells the visitor and offers a pre-filled email to tech@ridescooty.com instead, so no lead is lost.
