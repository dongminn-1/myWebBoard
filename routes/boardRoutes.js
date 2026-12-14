// express module 불러오기
const express = require('express');
// 라우터 생성
const router = express.Router();
// 글쓰기
router.route('/write')
.get((req,res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    return res.render('write', {userid: req.session.userid});
})
.post(async(req,res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    // post data 가져오기
    const {title, content} = req.body;
    if( !title || !content ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
    // 글 등록
    try{
        let sql = `insert into board values(NULL, ?, ?, ?, 0, now(), '')`;

        let [results] = await dbConn.query(sql, [
            req.session.userid, title, content
        ]);
        console.log('글쓰기 성공:', results);
        // 글 작성 후 목록으로 이동
        return res.redirect('/board/list');
    } catch(err){
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

// 리스트 페이지
router.route('/list{/*page}')
.get(async (req,res)=>{

    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    let page = Number(req.params.page || 0);
    let keyword = req.query.keyword || '';
    if( isNaN(page) || page < 0 ) page = 0;

    // db 연결
    let dbConn = require('../db/dbConnect');

    // 전체 글의 수 확인
    let totalCount = 0;
    let pageCount = 5;
    let totalPage = 0;
    let offset = 0;
    try{
        let sql;
        let results;
        // 검색어가 있는 경우
        if( keyword ) {
            sql = `select count(*) as cnt from board
                   where title like ? or content like ?`;
            [results] = await dbConn.query(sql, [
                '%' + keyword + '%',
                '%' + keyword + '%'
            ]);
        }
        // 검색어가 없는 경우
        else {
            sql = 'select count(*) as cnt from board';
            [results] = await dbConn.query(sql);
        }
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        if( totalPage == 0 ) {
            page = 0;
        }
        else if( page >= totalPage ) {
            page = totalPage-1;
        }
        offset = page * pageCount;
    } catch(err) {
        console.error('전체 글 개수 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }

    // 해당 페이지의 글 목록 조회
    try{
        let sql;
        let rows;

        // 검색어가 있는 경우
        if( keyword ) {
            sql = `select idx, userid, title, reg_date, hit
                   from board
                   where title like ? or content like ?
                   order by idx desc
                   limit ${offset}, ${pageCount}`;
            [rows] = await dbConn.query(sql, [
                '%' + keyword + '%',
                '%' + keyword + '%'
            ]);
        }
        // 검색어가 없는 경우
        else {
            sql = `select idx, userid, title, reg_date, hit
                   from board
                   order by idx desc
                   limit ${offset}, ${pageCount}`;
            [rows] = await dbConn.query(sql);
        }
        return res.render('list', {
            rows: rows,
            page: page,
            totalPage: totalPage,
            totalCount: totalCount,
            userid: req.session.userid,
            keyword: keyword,
            mylist: false
        });
    } catch(err) {
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});

// 내가 쓴 글 보기
router.route('/mylist{/*page}')
.get(async (req,res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    let page = Number(req.params.page || 0);
    if( isNaN(page) || page < 0 ) page = 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
    // 전체 글의 수 확인
    let totalCount = 0;
    let pageCount = 5;
    let totalPage = 0;
    let offset = 0;
    try{
        // 로그인한 사용자가 작성한 글의 수 확인
        let sql = 'select count(*) as cnt from board where userid = ?';
        let [results] = await dbConn.query(sql, [
            req.session.userid
        ]);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        if( totalPage == 0 ) {
            page = 0;
        }
        else if( page >= totalPage ) {
            page = totalPage-1;
        }
        offset = page * pageCount;
    } catch(err) {
        console.error('내가 쓴 글 개수 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }

    // 내가 작성한 글 목록 조회
    try{
        let sql = `select idx, userid, title, reg_date, hit
                   from board
                   where userid = ?
                   order by idx desc
                   limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql, [
            req.session.userid
        ]);
        return res.render('list', {
            rows: rows,
            page: page,
            totalPage: totalPage,
            totalCount: totalCount,
            userid: req.session.userid,
            keyword: '',
            mylist: true
        });
    } catch(err) {
        console.error('내가 쓴 글 목록 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});

// 글보기
router.route('/view/:idx')
.get(async (req,res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    // 글 번호 파라메터 받기
    let idx = req.params.idx;
    let page = Number(req.query.page || 0);
    if( isNaN(page) || page < 0 ) page = 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
    function nl2br(str){
        if( typeof str != 'string') return str;
        str = str.replace(/&/g, '&amp;');
        str = str.replace(/</g, '&lt;');
        str = str.replace(/>/g, '&gt;');
        return str.replace(/\n/g, '<br>');
    }
    try{
        // 해당 글 불러오기
        let sql = `select * from board where idx = ?`;
        let [rows] = await dbConn.query(sql, [idx]);
        if( rows.length == 0 ) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }
        // 글 작성자가 아닌 경우 조회수 증가
        if( rows[0].userid != req.session.userid ) {
            let hitSql = `update board set hit = hit + 1 where idx = ?`;
            await dbConn.query(hitSql, [idx]);
            rows[0].hit = Number(rows[0].hit) + 1;
        }

        // 개행 처리
        rows[0].content = nl2br(rows[0].content);

        // 글 작성자 확인
        let isOwner = (rows[0].userid == req.session.userid);
        return res.render('view', {
            row: rows[0],
            page: page,
            isOwner: isOwner
        });
    } catch(err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
});

// 글 수정
router.route('/edit/:idx')
.get(async (req, res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    let idx = req.params.idx;
    let page = Number(req.query.page || 0);
    if( isNaN(page) || page < 0 ) page = 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
   
    try{
        // 해당 글 불러오기
        let sql = `select * from board where idx = ?`;
        let [rows] = await dbConn.query(sql, [idx]);
        if( rows.length == 0 ) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }
        // 작성자 확인
        if( rows[0].userid != req.session.userid ) {
            return res.status(403).send('작성자만 수정할 수 있습니다.');
        }
        return res.render('edit', {
            row: rows[0],
            page: page
        });
    } catch(err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        return res.status(400).send('글 조회 오류');
    }
})
.post(async (req, res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    let idx = req.params.idx;
    let page = Number(req.body.page || 0);
    if( isNaN(page) || page < 0 ) page = 0;
    // post data 가져오기
    let {title, content} = req.body;
    if( !title || !content ) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    // db 연결
    let dbConn = require('../db/dbConnect');
    try{
        // 해당 글의 작성자 확인
        let checkSql = `select userid from board where idx = ?`;
        let [rows] = await dbConn.query(checkSql, [idx]);
        if( rows.length == 0 ) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }
        if( rows[0].userid != req.session.userid ) {
            return res.status(403).send('작성자만 수정할 수 있습니다.');
        }
        // 글 수정 쿼리
        let sql = `update board set title=?, content=? where idx = ?`;
        let [results] = await dbConn.query(sql, [
            title, content, idx
        ]);
        console.log('글 수정 성공:', results);
        // 수정 후 목록으로 이동
        if( page > 0 ) {
            return res.redirect('/board/list/' + page);
        }
        return res.redirect('/board/list');
    } catch(err) {
        console.error('update 쿼리 오류:', err);
        return res.status(400).send('글 수정 오류');
    }
});

// 글 삭제
router.route('/del/:idx')
.get(async (req, res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    let idx = req.params.idx;
    let page = Number(req.query.page || 0);
    if( isNaN(page) || page < 0 ) page = 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
    try{
        // 해당 글의 작성자 확인
        let sql = `select userid from board where idx = ?`;
        let [rows] = await dbConn.query(sql, [idx]);
        if( rows.length == 0 ) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }
        if( rows[0].userid != req.session.userid ) {
            return res.status(403).send('작성자만 삭제할 수 있습니다.');
        }
        return res.render('del', {
            idx: idx,
            page: page
        });
    } catch(err) {
        console.error('글 삭제 조회 오류:', err);
        return res.status(400).send('글 삭제 오류');
    }
})
.post(async (req, res)=>{
    // 로그인 확인
    if( !req.session.userid ) {
        return res.redirect('/users/login');
    }
    let idx = req.params.idx;
    let page = Number(req.body.page || 0);
    if( isNaN(page) || page < 0 ) page = 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
    try{
        // 해당 글의 작성자 확인
        let checkSql = `select userid from board where idx = ?`;
        let [rows] = await dbConn.query(checkSql, [idx]);
        if( rows.length == 0 ) {
            return res.status(400).send('글이 존재하지 않습니다.');
        }
        if( rows[0].userid != req.session.userid ) {
            return res.status(403).send('작성자만 삭제할 수 있습니다.');
        }
        // 글 삭제 쿼리
        let sql = `delete from board where idx = ?`;
        let [results] = await dbConn.query(sql, [idx]);
        console.log('글 삭제 성공:', results);
        // 삭제 후 목록으로 이동
        if( page > 0 ) {
            return res.redirect('/board/list/' + page);
        }
        return res.redirect('/board/list');
    } catch(err) {
        console.error('delete 쿼리 오류:', err);
        return res.status(400).send('글 삭제 오류');
    }
});
// 모듈 내보내기
module.exports = router;