const db = require('../config/database');
const ReviewModel = require('../models/ReviewModel');

const UserController = {
    getProfile: async (req, res) => {
        try {
            const userId = req.session.userId;
            
            if (!userId) {
                return res.redirect('/auth/login');
            }
            
            const [users] = await db.execute(
                'SELECT id, email, first_name, last_name, phone, avatar, role FROM users WHERE id = ?',
                [userId]
            );
            
            if (users.length === 0) {
                return res.redirect('/auth/login');
            }
            
            const user = users[0];
            
            const [favorites] = await db.execute(
                `SELECT e.* FROM events e
                 JOIN favorites f ON e.id = f.event_id
                 WHERE f.user_id = ?`,
                [userId]
            );
            
            const [going] = await db.execute(
                `SELECT e.* FROM events e
                 JOIN participants p ON e.id = p.event_id
                 WHERE p.user_id = ? AND p.status = 'going'`,
                [userId]
            );
            
            const reviews = await ReviewModel.getUserReviews(userId);
            
            const [proposals] = await db.execute(
                'SELECT * FROM proposals WHERE user_id = ? ORDER BY created_at DESC',
                [userId]
            );
            
            const allReviews = await ReviewModel.getAllReviews(userId);
            
            const [notifications] = await db.execute(
                'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
                [userId]
            );
            
            res.render('user/profile', {
                path: '/user/profile',
                user,
                favorites,
                going,
                reviews,
                proposals,
                allReviews,
                notifications,
                success: req.flash('success'),
                error: req.flash('error')
            });
        } catch (error) {
            console.error('GetProfile error:', error);
            req.flash('error', 'Ошибка загрузки профиля');
            res.redirect('/');
        }
    },

    updateProfile: async (req, res) => {
        try {
            const userId = req.session.userId;
            const { first_name, last_name, phone } = req.body;
            
            let avatar = null;
            if (req.file) {
                avatar = `/images/uploads/avatars/${req.file.filename}`;
            }
            
            let query = 'UPDATE users SET first_name = ?, last_name = ?, phone = ?';
            const params = [first_name, last_name, phone];
            
            if (avatar) {
                query += ', avatar = ?';
                params.push(avatar);
            }
            
            query += ' WHERE id = ?';
            params.push(userId);
            
            await db.execute(query, params);
            
            req.flash('success', 'Профиль обновлен');
            res.redirect('/user/profile');
        } catch (error) {
            console.error('UpdateProfile error:', error);
            req.flash('error', 'Ошибка обновления профиля');
            res.redirect('/user/profile');
        }
    },

    clearNotifications: async (req, res) => {
        try {
            const userId = req.session.userId;
            await db.execute('DELETE FROM notifications WHERE user_id = ?', [userId]);
            res.json({ success: true });
        } catch (error) {
            console.error('Clear notifications error:', error);
            res.status(500).json({ success: false });
        }
    }
};

module.exports = UserController;
