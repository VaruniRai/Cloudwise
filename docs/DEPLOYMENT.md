# Free cloud deployment checklist

CloudWise has been successfully deployed using Vercel and Supabase.

Frontend URL: https://cloudwise-rho.vercel.app
Backend URL: https://cloudwise-rho.vercel.app
Backend Health: https://cloudwise-rho.vercel.app/health

GitHub Repository: https://github.com/VaruniRai/Cloudwise

Do not redeploy after the hackathon deadline.
## A. Set up Supabase
1. Open https://supabase.com/dashboard and create a **Free** project.
2. Open SQL Editor, paste the complete `docs/schema.sql` file and run it once.
3. Open project Connect / API settings; copy Project URL and the **secret** key (or legacy service_role key). Keep it private. Do not use a publishable/anon key for this backend.
4. Check the `scenarios` table exists with RLS enabled. No files are stored in object storage.
Official API guidance: https://supabase.com/docs/guides/api/creating-routes

## B. Create your own public GitHub repo
1. 1. Public GitHub repository already created:
   https://github.com/VaruniRai/Cloudwise

   The repository is public and contains the CloudWise project.
2. Extract the project ZIP. Open a terminal in the CloudWise directory containing package.json. Update README name and roll number, review the code, run `npm test`.
3. Use Git with your own real credentials. Example commands:
```sh
git init
git add package.json .gitignore .env.example lib api tests scripts vercel.json
git commit -m "Implement CloudWise configuration and API"
git add public
git commit -m "Build advisor dashboard and scenario comparison"
git add README.md docs
git commit -m "Document cloud architecture and deployment"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/cloudwise-hackathon.git
git push -u origin main
```
These are example commit topics, not a claim that work happened in stages. Make your own genuine changes and commits during the allowed window. Never upload any actual key or local demo database. Confirm repo is public.

## C. Deploy on Vercel
1. Sign into https://vercel.com using GitHub and import your **public GitHub** repository. Choose Hobby/Free and framework preset Other. Root directory is the folder holding package.json; if you pushed from inside CloudWise, root is the repository root. Static output directory is public (already configured). No build command is needed.
2. Add Production environment variables in Vercel: SUPABASE_URL, SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY), ROLL_NO. Never put these in frontend JS, README, or screenshots.
3. Deploy. Vercel provides VERCEL_GIT_COMMIT_SHA when deployed from Git. Open the generated HTTPS URL.
4. Visit https://YOUR_PROJECT.vercel.app/health. Check your real roll number, problem 2, and first seven chars of the latest deployed GitHub commit.
5. Calculate the ERP template, change to Food delivery, save both, open the shared links in a private window, compare them, refresh. In Supabase, verify the rows exist. Confirm that the browser app itself never receives the secret key.
6. Before the deadline, update the README links and push your actual final commit. Verify the new deployment's /health commit matches that commit.
Official API guidance: https://vercel.com/docs/functions/runtimes/node-js

## D. Demo video and form
Record your own walkthrough in 2–3 minutes following DEMO_SCRIPT.md. Show the live Vercel URL (not localhost), costs, scaling, rules, shared scenario and comparison, /health, GitHub, and cloud database with keys hidden. Upload privately to YouTube (Unlisted) or Drive (Anyone with the link can view) as the PDF requires. Confirm link access in an incognito window.
Upload the standalone architecture diagram PNG into the form. Copy the actual live URLs, not placeholders. Keep the deployed app active 7 days after deadline; open it daily and check /health. Do not redeploy after deadline.
