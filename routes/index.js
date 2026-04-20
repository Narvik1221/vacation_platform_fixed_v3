const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const setUserMiddleware = require('../middleware/setUserMiddleware');

const ReviewController = require('../controllers/reviewController');
const ProposalController = require('../controllers/proposalController');
const ParticipantController = require('../controllers/participantController');
const UserController = require('../controllers/userController');
const OrganizerController = require('../controllers/organizerController');
const EventController = require('../controllers/eventController');

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let dest = 'public/images/uploads/';
    if (file.fieldname === 'avatar') dest += 'avatars/';
    else if (file.fieldname === 'media' || file.fieldname === 'event_pic' || file.fieldname === 'image') dest += 'event_pics/';
    else if (file.fieldname === 'feed_image') dest += 'feed_posts/';
    else dest += 'temp/';
    
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  if (mimetype && extname) return cb(null, true);
  cb(new Error('Только изображения!'), false);
};

const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter });
const uploadNone = multer().none();

router.use(setUserMiddleware);

router.use('/', require('./publicRoutes'));
router.use('/auth', require('./authRoutes'));
router.use('/events', require('./eventRoutes'));

router.get('/organizer/dashboard', authMiddleware, roleMiddleware(['organizer', 'admin']), OrganizerController.getDashboard);
router.get('/organizer/events', authMiddleware, roleMiddleware(['organizer', 'admin']), OrganizerController.getMyEvents);
router.get('/organizer/events/create', authMiddleware, roleMiddleware(['organizer', 'admin']), (req, res) => res.render('events/create'));
router.post('/organizer/events/create', authMiddleware, roleMiddleware(['organizer', 'admin']), upload.fields([{ name: 'media', maxCount: 1 }]), EventController.createEvent);
router.post('/organizer/proposals/take/:id', authMiddleware, roleMiddleware(['organizer', 'admin']), OrganizerController.takeProposal);
router.get('/organizer/events/:id/participants', authMiddleware, roleMiddleware(['organizer', 'admin']), OrganizerController.getEventParticipants);
router.get('/organizer/:id', OrganizerController.getOrganizerProfile);

router.get('/user/going', authMiddleware, ParticipantController.getMyGoing);

router.use('/user', authMiddleware, require('./userRoutes'));
router.use('/admin', authMiddleware, roleMiddleware(['admin']), require('./adminRoutes'));

router.post('/partners/apply', uploadNone, require('../controllers/partnerController').applyPartner);

router.get('/proposals', ProposalController.getProposals);
router.post('/proposals/vote/:id', authMiddleware, uploadNone, ProposalController.vote);
router.delete('/proposals/:id', authMiddleware, ProposalController.delete);

router.get('/api/cookie-consent', (req, res) => {
    res.json({ accepted: req.session.cookieAccepted === true });
});

router.post('/api/cookie-consent', uploadNone, (req, res) => {
    req.session.cookieAccepted = true;
    res.json({ success: true });
});

router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      req.flash('error', 'Файл слишком большой! Максимальный размер: 5 MB');
      return res.redirect('back');
    }
    if (err.code === 'UNEXPECTED_FILE') {
      req.flash('error', 'Неожиданное поле для загрузки файла');
      return res.redirect('back');
    }
  }
  if (err.message && err.message.includes('Только изображения')) {
    req.flash('error', err.message);
    return res.redirect('back');
  }
  next(err);
});

module.exports = router;