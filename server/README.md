<div dir="rtl">

# Full Snack: צד השרת

ה-API של Full Snack: Express, Sequelize, ומסד MySQL או SQLite.

## הרצה מקומית

צריך Node 22.9 ומעלה. בלי הגדרות, השרת משתמש בקובץ SQLite מקומי:

</div>

```bash
npm install
npm run seed     # נתוני דמו
npm run dev      # http://localhost:3100
```

<div dir="rtl">

משתמש הדמו הוא `noacodes` עם הסיסמה `snack1234`. אין להריץ `seed` על מסד של אתר פעיל.

## מעבר מגרסה 1

1. מגבים את מסד הנתונים.
2. מעתיקים את `.env.example` ל-`.env` וממלאים את פרטי ה-MySQL ואת `SESSION_SECRET`.
3. מעתיקים את הקבצים שהועלו בגרסה 1 אל `public/files`.
4. מריצים `npm run migrate`.

המיגרציה מוסיפה טבלאות ועמודות, מרחיבה שתי עמודות טקסט וממירה תגובות ישנות מ-JSON של draft-js לטקסט רגיל. היא לא מוחקת טבלאות או עמודות, ואפשר להריץ אותה שוב. ה-API השתנה, ולכן צד הלקוח של גרסה 1 לא יעבוד מול השרת הזה.

## פקודות

| פקודה | מה היא עושה |
|---|---|
| `npm run dev` | שרת עם טעינה מחדש |
| `npm start` | שרת לייצור (עם `NODE_ENV=production`) |
| `npm run migrate` | עדכון מבנה המסד |
| `npm test` | בדיקות API. להרצה מול MySQL ריק: `TEST_DB_NAME` ופרטי החיבור |

## מבנה

- `routes` – נקודות הקצה
- `lib` – התחברות, העלאת קבצים, בדיקת קלט, התראות ומיגרציה
- `models/index.js` – כל הטבלאות והקשרים

</div>
