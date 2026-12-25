<div dir="rtl">

# Full Snack v2

[![CI](https://github.com/leebaronx3/v2-fullsnack/actions/workflows/ci.yml/badge.svg)](https://github.com/leebaronx3/v2-fullsnack/actions/workflows/ci.yml)

אתר של רעיונות לפרויקטי Full Stack. כל פרויקט הוא שקית חטיף במכונה: בוחרים אחד, בונים אותו שלב אחרי שלב ומראים איך יצא.

**[לדמו החי](https://leebaronx3.github.io/v2-fullsnack/)**. בעמוד ההתחברות יש כפתור "Continue as noacodes" שנכנס בלי הרשמה. מה שעושים בדמו נשמר רק בדפדפן שלכם.

![דף הבית](docs/home.png)

## מה יש באתר

- **מכונה בתלת-ממד:** בוחרים פרויקט בלחיצה, לפי קוד או בהפתעה. בדפדפן בלי WebGL מופיעה גרסה שטוחה
- **יומן בנייה:** מסמנים שלבים, כותבים עדכונים ומקבלים פרגונים. הדף נעשה ציבורי עם העדכון הראשון
- **קומבו:** סדרת פרויקטים שבנויים זה על זה, עם מעקב התקדמות
- **מכונת רעיונות:** שלושה גלגלים שמרכיבים רעיון, וממנו ישר לטופס הפרסום
- **פרופיל:** חותמות ופעילות יומית
- **חיפוש מהיר** (`Ctrl+K`), מצב לילה, דיונים, התראות, והורדת README מוכן לפרויקט

![עמוד פרויקט](docs/project.png)

## הרצה מקומית

צריך Node 22.18 ומעלה. מסד הנתונים הוא קובץ SQLite מקומי, בלי התקנה.

</div>

```bash
npm install
npm run seed     # demo data
npm run dev      # http://localhost:3000
```

<div dir="rtl">

משתמש הדמו הוא `noacodes` עם הסיסמה `snack1234`. אין להריץ `seed` על מסד של אתר פעיל.

| פקודה                   | מה היא עושה                                                         |
| ----------------------- | ------------------------------------------------------------------- |
| `npm run lint`          | Biome: בדיקת קוד ועיצוב אחיד. `npm run format` גם מתקן              |
| `npm run typecheck`     | בדיקת טיפוסים בכל הפרויקט                                           |
| `npm test`              | בדיקות ה-API והיחידה                                                |
| `npm run test:e2e`      | בדיקות בדפדפן. לפני הפעם הראשונה: `npx playwright install chromium` |
| `npm run test:e2e:demo` | אותן בדיקות מול הדמו                                                |
| `npm run build`         | גרסת ייצור של הלקוח, לתיקייה `client/dist`                          |

## איך זה בנוי

| תיקייה            | תוכן                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `client`          | React 19, ‏TypeScript, ‏Vite, ‏React Router, ‏TanStack Query, ‏three.js                                |
| `server`          | Express 5, ‏TypeScript, ‏Zod, ‏Sequelize, ‏SQLite או MySQL                                            |
| `shared/api.ts`   | הטיפוסים של ה-API. השרת נבדק מולם והלקוח נשען עליהם, ולכן שינוי ששובר צד אחד נתפס בבדיקת הטיפוסים |
| `shared`          | גם כללי הטפסים, החותמות ונתוני הדמו, שמשותפים לשרת ולדמו                                          |
| `client/src/demo` | ה-API של הדמו החי. רץ בדפדפן, כי GitHub Pages מגיש רק קבצים. לא נכנס ל-build הרגיל                |
| `e2e`             | בדיקות Playwright                                                                                 |

- השרת מריץ TypeScript ישירות ב-Node, בלי שלב build.
- three.js נטען בנפרד, רק בעמודים שיש בהם שקית בתלת-ממד.
- ההתחברות נשמרת בעוגייה חתומה שאינה נגישה ל-JavaScript, ושינוי סיסמה מנתק את שאר המכשירים.

## העלאה לאוויר

1. מעתיקים את `server/.env.example` ל-`server/.env` וממלאים. ב-`NODE_ENV=production` חובה להגדיר `SESSION_SECRET`.
2. מריצים `npm run migrate -w server` ואז `npm start -w server`.
3. מגישים את `client/dist`, ומפנים כל כתובת שאינה קובץ אל `index.html`.

הכי פשוט להגיש את שני הצדדים מאותה כתובת. אם השרת בכתובת אחרת, מגדירים `VITE_API_URL` לפני ה-build ואת `CLIENT_ORIGINS` בשרת, ושתיהן צריכות להיות תחת אותו דומיין.

## מעבר מגרסה 1

מגבים את המסד, מעתיקים את הקבצים שהועלו לתיקיית ההעלאות, ממלאים את פרטי ה-MySQL ב-`server/.env` ומריצים `npm run migrate -w server`. המיגרציה מוסיפה טבלאות ועמודות, מרחיבה שתי עמודות טקסט וממירה תגובות ישנות לטקסט רגיל. היא לא מוחקת טבלאות או עמודות.

הגרסה הקודמת: [FullSnack](https://github.com/leebaronx3/FullSnack) ו-[FullSnackServer](https://github.com/leebaronx3/FullSnackServer).

</div>
