 // 환경변수 불러오기
require('dotenv').config();
// express module
const express = require('express');
// path module
const path = require('path');
// crypto module
const crypto = require('crypto');

// 서버 생성
const app = express();
// 포트 설정
const PORT = Number(process.env.PORT) || 3000;

// 뷰 엔진 설정
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 정적 파일 서비스 설정
app.use(express.static(path.join(__dirname, 'public')));

// 바디파서
app.use(express.json());
app.use(express.urlencoded({extended:true}));

// 세션 설정
const session = require('express-session');
app.use(session({
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000*60*60*24,
        httpOnly: true
    }
}));
// '/' 경로 접속
app.get('/', (req,res)=>{
    // 로그인 여부 확인
    if( req.session.userid ) {
        return res.redirect('/board/list');
    } else {
        return res.redirect('/users/login');
    }
});

// 라우터 미들웨어 등록
app.use('/users', require('./routes/userRoutes'));
app.use('/board', require('./routes/boardRoutes'));

// 서버 실행
app.listen(PORT, '0.0.0.0', ()=>{
    console.log(`Server is running on port:${PORT}`);
});