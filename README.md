# NCM 103 Infection Control – Offline Study and Exam App

Dalawang pahina: **Student** (`index.html`) at **Clinical Instructor** (`ci.html`).
Frontend = GitHub Pages. Backend = Google Apps Script + Google Sheets.

## 1. Backend (Apps Script)
1. Gumawa ng bagong **Google Sheet** (halimbawa "NCM103 Data").
2. **Extensions → Apps Script**. Sa editor, gumawa ng dalawang script file: `Code.gs` at `ExamData.gs`. I-paste ang laman ng mga file sa folder `backend/`.
3. **Project Settings → Show "appsscript.json" manifest file**, tapos i-paste ang laman ng `backend/appsscript.json`.
4. Piliin ang function `startSetup` at i-**Run**. Payagan ang permissions. Buksan ang **Execution log** at kopyahin ang **setup code** (isang beses lang magagamit para gawin ang CI account).
5. **Deploy → New deployment → Web app**: *Execute as: Me*, *Who has access: Anyone*. Kopyahin ang **/exec URL**.
6. (Optional) I-run ang `installDailyBackup` para may daily backup ang sheet.

## 2. Frontend (GitHub Pages)
1. Buksan ang `config.js` at ilagay ang URL: `window.NCM_CONFIG = { apiUrl: 'https://script.google.com/macros/s/XXXX/exec' };`
2. I-push ang lahat ng laman ng folder na ito sa isang GitHub repository (root).
3. **Settings → Pages → Deploy from branch → main / root**.
4. Student link: `https://<username>.github.io/<repo>/`  
   CI link: `https://<username>.github.io/<repo>/ci.html`

## 3. Unang gamit
1. Buksan ang `ci.html`, ilagay ang setup code, pangalan, email at password.
2. Sa **Settings**: tingnan ang Semester/AY, time limit, registration mode (open o roster-only), at mag-import ng roster (CSV: `ID, Last, First, MI, Section, Group`).
3. Sa **Exam control**: buksan ang exam per section × group kapag handa na.
4. Ipa-register sa students (online) ang account: Student ID (numbers lang) + 4-digit PIN. Pagkatapos, puwede na offline.

## Pag nag-update ng files
Dagdagan ang `VERSION` sa `sw.js` (hal. `ncm103-v2`) para ma-refresh ang cache ng mga device. Kapag binago ang `Code.gs`, mag-**Deploy → Manage deployments → New version**.

## Mga paalala
- Messenger in-app browser: hindi maaasahan ang offline doon. Ipabukas sa Chrome/Safari at "Add to Home screen".
- Ang 30 real exam items ay nasa server (`ExamData.gs`) lang; hindi dina-download ng students bago ang exam.
- Ang practice quizzes ay bagong items na kapareho ng estilo ng Evaluation Exam. Paki-review.
- Ang transmutation table ay nilinis mula sa typos ng source; i-verify.

## Developer
Jemuel C. Mari, MAN, RN, LPT  
Lecturer | Teacher V  
College of Science, Department of Nursing
