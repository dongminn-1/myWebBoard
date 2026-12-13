// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// 회원가입
router.route('/reg')
.get((req, res)=>{
    // 이미 로그인되어 있으면 게시판으로 이동
    if( req.session.userid ) {
        return res.redirect('/board/list');
    }
    res.render('register');
})
.post(async (req, res)=>{
    // post data 가져오기
    const {userid, passwd, name, email} = req.body;
    if( !userid || !passwd || !name || !email ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 사용자 존재 여부 조회
    try{
        let sql = `select * from user where userid = ?`;
        let [rows] = await dbConn.query(sql, [userid]);
        if( rows.length > 0 ) {
            console.error('중복 아이디');
            return res.render('register_res', {
                error: true,
                msg: '이미 사용중인 아이디 입니다.'
            });
        }
    } catch(err){
        console.error('select 쿼리 실행 오류 발생:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
    // 사용자 추가
    try{
        let sql = `insert into user values(?, password(?), ?, ?, now())`;
        let [results] = await dbConn.query(sql, [userid, passwd, name, email]);
        console.log('사용자 등록 성공:', results);
        return res.render('register_res', {
            error: false,
            name: name
        });
    } catch(err){
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});
// 로그인
router.route('/login')
.get((req, res)=>{
    // 이미 로그인되어 있으면 게시판으로 이동
    if( req.session.userid ) {
        return res.redirect('/board/list');
    }
    res.render('login');
})
.post(async (req, res)=>{
    // post data 가져오기
    const {userid, passwd} = req.body;
    if( !userid || !passwd ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 사용자 확인
    try{
        let sql = `select * from user where userid = ? and passwd = password(?)`;
        let [rows] = await dbConn.query(sql, [userid, passwd]);
        if( rows.length == 0 ) {
            console.error('로그인 오류');
            return res.render('login_res', {
                error: true,
                msg: '아이디 또는 비밀번호가 일치하지 않습니다.'
            });
        }
        // 로그인 성공
        console.log('사용자 로그인:', userid);
        let name = rows[0].name;
        // 기존 세션 재생성
        req.session.regenerate((err)=>{
            if( err ) {
                console.error('세션 생성 오류:', err);
                return res.status(500).send('세션 생성 오류');
            }
            // 세션에 인증 정보 저장
            req.session.userid = userid;
            req.session.name = name;
            // 세션 저장 후 게시판으로 이동
            req.session.save((err)=>{
                if( err ) {
                    console.error('세션 저장 오류:', err);
                    return res.status(500).send('세션 저장 오류');
                }
                return res.redirect('/board/list');
            });
        });
    } catch(err){
        console.error('select 쿼리 실행 오류 발생:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});
// 로그아웃
router.route('/logout')
.post((req, res)=>{
    // 세션 삭제
    req.session.destroy((err)=>{
        if( err ) {
            console.error('로그아웃 오류:', err);
            return res.status(500).send('로그아웃 오류');
        }
        // 세션 쿠키 삭제
        res.clearCookie('connect.sid');
        // 로그인 페이지로 이동
        return res.redirect('/users/login');
    });
});

// 사용자 정보
router.route('/info')
.get((req, res)=>{
    // 세션에서 인증 정보 얻기
    let userid = req.session.userid;
    let name = req.session.name;
    if( !userid || !name ) {
        return res.status(401).send('로그인이 필요합니다.');
    }
    return res.status(200).send(`사용자 정보: ${userid} / ${name}`);
});

// 모듈 내보내기
module.exports = router;