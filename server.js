const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// 确保 uploads 文件夹存在
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 配置 multer：文件上传到 public/uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // 用时间戳 + 随机数避免重名
    const uniqueSuffix = Date.now() + '-' + Math.floor(Math.random() * 1000);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// 静态文件
app.use(express.static(path.join(__dirname, 'public')));

// 上传接口
app.post('/upload', upload.single('video'), (req, res) => {
  if (!req.file) {
    return res.status(400).send('没有上传文件');
  }
  const videoUrl = `/uploads/${req.file.filename}`;
  res.json({ videoUrl });
});

io.on('connection', (socket) => {
  console.log('用户连接:', socket.id);

  socket.on('join-room', (room) => {
    socket.join(room);
    console.log(`${socket.id} 加入房间 ${room}`);
  });

  // 广播视频 URL
  socket.on('video-load', ({ room, videoUrl }) => {
    io.to(room).emit('video-load', videoUrl);
  });

  // 同步播放控制
  socket.on('video-play', (room) => io.to(room).emit('video-play'));
  socket.on('video-pause', (room) => io.to(room).emit('video-pause'));
  socket.on('video-seek', ({ room, time }) => io.to(room).emit('video-seek', time));

  // 聊天
  socket.on('chat-message', ({ room, username, message }) => {
    io.to(room).emit('chat-message', { username, message });
  });
});

// ... 你的其他代码

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log('上传的视频会保存在 public/uploads 文件夹');
});
