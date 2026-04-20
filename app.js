const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
    secret: 'test',
    resave: false,
    saveUninitialized: true
}));

const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'event_platform'
});

app.get('/', (req, res) => {
    res.send('<h1>Сервер работает!</h1><a href="/test">Перейти к тесту лайков</a>');
});

app.get('/test', async (req, res) => {
    try {
        const [reviews] = await db.execute(`
            SELECT r.*, u.first_name,
            (SELECT COUNT(*) FROM review_likes WHERE review_id = r.id) as likes_count
            FROM reviews r
            JOIN users u ON r.user_id = u.id
            ORDER BY r.created_at DESC
            LIMIT 10
        `);
        
        let html = `
            <!DOCTYPE html>
            <html>
            <head><title>Тест лайков</title>
            <style>
                .review { border:1px solid #ccc; padding:15px; margin:10px; border-radius:10px; }
                button { background:#ff4444; color:white; border:none; padding:5px 15px; border-radius:5px; cursor:pointer; }
            </style>
            </head>
            <body>
            <h1>Тест лайков и отзывов</h1>
            <h2>Добавить отзыв</h2>
            <form action="/add-review" method="POST">
                <input type="text" name="comment" placeholder="Ваш отзыв" required style="width:300px;padding:10px;">
                <button type="submit">Опубликовать</button>
            </form>
            <h2>Отзывы</h2>
        `;
        
        for (const review of reviews) {
            html += `
                <div class="review" data-id="${review.id}">
                    <p><strong>${review.first_name || 'User'}</strong></p>
                    <p>${review.comment}</p>
                    <button onclick="like(${review.id}, this)">❤️ Лайк</button>
                    <span class="likes">${review.likes_count || 0}</span>
                </div>
            `;
        }
        
        html += `
            <script>
                async function like(id, btn) {
                    const span = btn.nextElementSibling;
                    const res = await fetch('/like/' + id, {method:'POST'});
                    const data = await res.json();
                    if(data.success) {
                        span.textContent = data.likes;
                    } else {
                        alert('Ошибка: ' + (data.error || 'Неизвестная ошибка'));
                    }
                }
            </script>
            </body></html>
        `;
        res.send(html);
    } catch(e) {
        res.send('Ошибка: ' + e.message);
    }
});

app.post('/add-review', async (req, res) => {
    const { comment } = req.body;
    await db.execute('INSERT INTO reviews (user_id, event_id, comment) VALUES (?, 50, ?)', [1, comment]);
    res.redirect('/test');
});

app.post('/like/:id', async (req, res) => {
    const reviewId = req.params.id;
    const userId = 1;
    
    const [existing] = await db.execute('SELECT * FROM review_likes WHERE review_id = ? AND user_id = ?', [reviewId, userId]);
    
    if (existing.length > 0) {
        await db.execute('DELETE FROM review_likes WHERE review_id = ? AND user_id = ?', [reviewId, userId]);
    } else {
        await db.execute('INSERT INTO review_likes (review_id, user_id) VALUES (?, ?)', [reviewId, userId]);
    }
    
    const [count] = await db.execute('SELECT COUNT(*) as total FROM review_likes WHERE review_id = ?', [reviewId]);
    const [userLiked] = await db.execute('SELECT * FROM review_likes WHERE review_id = ? AND user_id = ?', [reviewId, userId]);
    
    res.json({ success: true, liked: userLiked.length > 0, likes: count[0].total });
});

app.listen(3000, () => {
    console.log('✅ Сервер на http://localhost:3000');
    console.log('✅ Откройте http://localhost:3000/test');
});
