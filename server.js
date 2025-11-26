const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static('public'));

// DB 설정
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'rsvp',
  password: process.env.DB_PASSWORD || 'rsvp123',
  database: process.env.DB_NAME || 'rsvp_db'
};

let pool;

// DB 초기화
async function initDB() {
  try {
    pool = mysql.createPool(dbConfig);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS rsvp (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        department VARCHAR(100) NOT NULL,
        attending ENUM('yes', 'no', 'maybe') NOT NULL,
        guests INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('Database initialized');
  } catch (err) {
    console.error('DB connection failed, retrying in 5s...', err.message);
    setTimeout(initDB, 5000);
  }
}

// 신청 등록
app.post('/api/rsvp', async (req, res) => {
  const { name, department, attending, guests } = req.body;

  if (!name || !department || !attending) {
    return res.status(400).json({ error: '필수 항목을 입력해주세요.' });
  }

  try {
    await pool.execute(
      'INSERT INTO rsvp (name, department, attending, guests) VALUES (?, ?, ?, ?)',
      [name, department, attending, guests || 0]
    );
    res.json({ success: true, message: '신청이 완료되었습니다.' });
  } catch (err) {
    res.status(500).json({ error: '신청 처리 중 오류가 발생했습니다.' });
  }
});

// 신청 목록 조회 (관리자)
app.get('/api/rsvp', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM rsvp ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: '조회 중 오류가 발생했습니다.' });
  }
});

// 통계 조회
app.get('/api/stats', async (req, res) => {
  try {
    const [total] = await pool.execute('SELECT COUNT(*) as count FROM rsvp');
    const [attending] = await pool.execute("SELECT COUNT(*) as count FROM rsvp WHERE attending = 'yes'");
    const [notAttending] = await pool.execute("SELECT COUNT(*) as count FROM rsvp WHERE attending = 'no'");
    const [maybe] = await pool.execute("SELECT COUNT(*) as count FROM rsvp WHERE attending = 'maybe'");
    const [guests] = await pool.execute("SELECT SUM(guests) as count FROM rsvp WHERE attending = 'yes'");

    res.json({
      total: total[0].count,
      attending: attending[0].count,
      notAttending: notAttending[0].count,
      maybe: maybe[0].count,
      totalGuests: guests[0].count || 0
    });
  } catch (err) {
    res.status(500).json({ error: '통계 조회 중 오류가 발생했습니다.' });
  }
});

// 삭제
app.delete('/api/rsvp/:id', async (req, res) => {
  try {
    await pool.execute('DELETE FROM rsvp WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: '삭제 중 오류가 발생했습니다.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  initDB();
});
