const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const multer = require('multer'); 
const app = express();

// --- 1. Middleware ---
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: './public/uploads/',
    filename: (req, file, cb) => {
        cb(null, file.fieldname + '-' + Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// --- 2. Database Connection ---
mongoose.connect('mongodb://localhost:27017/scholarshipDB')
.then(() => console.log("Database Connected Successfully!"))
.catch(err => console.log(err));

// --- 3. Schemas & Models ---
const Scholarship = mongoose.model('Scholarship', new mongoose.Schema({
    name: String, institute: String, benefits: String, minMarks: Number, country: String, deadline: String
}));

const Application = mongoose.model('Application', new mongoose.Schema({
    scholarshipId: mongoose.Schema.Types.ObjectId,
    scholarshipName: String,
    studentName: String,
    studentEmail: String,
    studentCnic: String,
    recentDegree: String,
    marks: Number,
    passingYear: Number,
    reason: String,
    status: { type: String, default: 'Pending' },
    appliedDate: { type: Date, default: Date.now }
}));

const SelectedFile = mongoose.model('SelectedFile', new mongoose.Schema({
    title: String,
    fileName: String,
    uploadDate: { type: Date, default: Date.now }
}));

// --- 4. Routes ---

// A. Intro Page
app.get('/', (req, res) => res.render('intro'));

// B. Home Page
app.get('/home', async (req, res) => {
    let query = {};
    if (req.query.search) {
        query = { 
            $or: [
                { name: new RegExp(req.query.search, 'i') },
                { country: new RegExp(req.query.search, 'i') }
            ] 
        };
    }
    const scholarships = await Scholarship.find(query);
    const resultFiles = await SelectedFile.find().sort({ uploadDate: -1 });
    res.render('index', { scholarships, resultFiles, isAdmin: false });
});

// C. Admin Authentication
app.get('/login', (req, res) => res.render('login', { error: null }));

app.post('/admin-login', (req, res) => {
    const teacherPassword = "UAF1122";
    if (req.body.password === teacherPassword) {
        res.redirect('/admin-menu'); 
    } else {
        res.render('login', { error: "Incorrect Password! This page is only for Admins" }); 
    }
});

// D. Admin Menu Hub
app.get('/admin-menu', async (req, res) => {
    const resultFiles = await SelectedFile.find();
    res.render('admin-menu', { isAdmin: true, resultFiles });
});

// E. Add New Scholarship Routes
app.get('/add-scholarship', (req, res) => {
    res.render('add-scholarship');
});

app.post('/add-scholarship', async (req, res) => {
    try {
        await new Scholarship(req.body).save();
        res.send("<script>alert('New Scholarship Posted!'); window.location.href='/admin-menu';</script>");
    } catch (err) {
        res.send("<script>alert('Error posting scholarship!'); window.location.href='/add-scholarship';</script>");
    }
});

// F. Result Management
app.post('/upload-list', upload.single('resultFile'), async (req, res) => {
    try {
        const newFile = new SelectedFile({
            title: req.body.title,
            fileName: req.file.filename
        });
        await newFile.save();
        res.send("<script>alert('Result File Uploaded!'); window.location.href='/admin-menu';</script>");
    } catch (err) {
        res.send("<script>alert('Upload Failed!'); window.location.href='/admin-menu';</script>");
    }
});

app.get('/delete-file/:id', async (req, res) => {
    await SelectedFile.findByIdAndDelete(req.params.id);
    res.redirect('/admin-menu');
});

// G. Admin Dashboard (Main Table View)
app.get('/admin-panel-secret', async (req, res) => {
    const applications = await Application.find();
    const scholarships = await Scholarship.find();
    res.render('admin-view', { applications, scholarships, isAdmin: true });
});

// NEW: Update Application Status (Selected / Not Selected)
app.get('/update-status/:id/:newStatus', async (req, res) => {
    try {
        await Application.findByIdAndUpdate(req.params.id, { status: req.params.newStatus });
        res.redirect('/admin-panel-secret');
    } catch (err) {
        res.send("<script>alert('Status update failed!'); window.location.href='/admin-panel-secret';</script>");
    }
});

// NEW: Delete Student Application
app.get('/delete-application/:id', async (req, res) => {
    await Application.findByIdAndDelete(req.params.id);
    res.redirect('/admin-panel-secret');
});

// H. Student Application Operations
app.get('/apply/:id', async (req, res) => {
    const scholarship = await Scholarship.findById(req.params.id);
    res.render('apply-form', { scholarship });
});

app.post('/submit-application', async (req, res) => {
    try {
        await new Application(req.body).save();
        res.send("<script>alert('Full Application Submitted Successfully!'); window.location.href='/home';</script>");
    } catch (err) {
        res.send("<script>alert('Submission Failed!'); window.location.href='/home';</script>");
    }
});

// I. Delete Scholarship
app.get('/delete-scholarship/:id', async (req, res) => {
    await Scholarship.findByIdAndDelete(req.params.id);
    res.redirect('/admin-panel-secret');
});

// --- 5. Server Setup ---
app.listen(3000, () => console.log(`Server is live at http://localhost:3000`));