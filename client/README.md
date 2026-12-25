<div dir="rtl">

# Full Snack: צד הלקוח

React ו-Vite. השרת נמצא ב-[server](../server).

## הרצה מקומית

צריך Node 20.19 ומעלה. קודם מפעילים את השרת (פורט 3100), ואז:

</div>

```bash
npm install
npm run dev      # http://localhost:3000
```

<div dir="rtl">

בפיתוח, Vite מעביר את `/api` ואת `/public` לשרת, ולכן אין צורך בהגדרות. כתובת אחרת לשרת: `API_PROXY=http://localhost:4000 npm run dev`.

## פקודות

| פקודה | מה היא עושה |
|---|---|
| `npm run dev` | סביבת פיתוח |
| `npm test` | בדיקות יחידה |
| `npm run build` | גרסת ייצור לתיקיית `dist` |

בייצור יש להפנות כל כתובת שאינה קובץ אל `index.html`. אם השרת יושב בכתובת אחרת, מגדירים `VITE_API_URL` לפני ה-build (ראו `.env.example`) ומוסיפים את כתובת האתר ל-`CLIENT_ORIGINS` בשרת. שתי הכתובות צריכות להיות תחת אותו דומיין, אחרת הדפדפן לא ישלח את עוגיית ההתחברות.

## מבנה

- `src/pages` – מסך לכל כתובת
- `src/components` – חלקים משותפים: `Pack` (השקית והמדף), `Machine` (המכונה), `BuildPanel`, `Discussion`
- `src/lib` – קריאות לשרת, התחברות, הודעות ועיבוד טקסט
- `src/styles` – עיצוב

</div>
