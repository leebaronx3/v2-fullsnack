<div dir="rtl">

# Full Snack v2

אתר של רעיונות לפרויקטי Full Stack. כל פרויקט הוא חטיף במכונה: בוחרים אחד, בונים אותו שלב אחרי שלב ומראים איך יצא.

![דף הבית](docs/home.png)

## מה יש באתר

- מכונת חטיפים שבוחרים ממנה פרויקט לפי קוד, או בהפתעה
- חיפוש וסינון לפי טכנולוגיה ורמה
- מעקב אחרי שלבי הבנייה ושיתוף התוצאה
- מדף אישי, פרופיל ציבורי, דיונים והתראות
- פרסום פרויקט עם תמונות, שלבים וקובץ נכסים

## הרצה מקומית

צריך Node 22.9 ומעלה. מסד הנתונים הוא קובץ SQLite מקומי, בלי התקנה.

</div>

```bash
# טרמינל 1
cd server
npm install
npm run seed
npm run dev

# טרמינל 2
cd client
npm install
npm run dev
```

<div dir="rtl">

האתר עולה ב-http://localhost:3000. משתמש הדמו הוא `noacodes` עם הסיסמה `snack1234`.

## מבנה

- [client](client): React ו-Vite
- [server](server): Express, Sequelize, ו-SQLite או MySQL

זו גרסה חדשה של [FullSnack](https://github.com/leebaronx3/FullSnack) ו-[FullSnackServer](https://github.com/leebaronx3/FullSnackServer).

</div>
