require('dotenv').config()

const express = require('express')
const Database = require('better-sqlite3')
const bcrypt = require('bcrypt')
const crypto = require('crypto')
const app = express()

const PORT = 5000

const ENCRYPTION_KEY = crypto
  .createHash('sha256')
  .update(process.env.VAULT_ENCRYPTION_KEY)
  .digest()

function encrypt(text) {
  const iv = crypto.randomBytes(16)

  const cipher = crypto.createCipheriv(
    'aes-256-gcm',
    ENCRYPTION_KEY,
    iv
  )

  let encrypted = cipher.update(text, 'utf8', 'hex')
  encrypted += cipher.final('hex')

  const authTag = cipher.getAuthTag()

  return [
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted
  ].join(':')
}

function decrypt(text) {
  const [ivHex, authTagHex, encryptedHex] = text.split(':')

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    ENCRYPTION_KEY,
    Buffer.from(ivHex, 'hex')
  )

  decipher.setAuthTag(
    Buffer.from(authTagHex, 'hex')
  )

  let decrypted = decipher.update(
    encryptedHex,
    'hex',
    'utf8'
  )

  decrypted += decipher.final('utf8')

  return decrypted
}

// ==========================
// CORS
// ==========================
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  next()
})

app.use(express.json())

// ==========================
// DATABASE
// ==========================
const db = new Database('securevault.db')

// Kullanıcılar
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`)

// Şifre kasası
db.exec(`
  CREATE TABLE IF NOT EXISTS vault_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    site_name TEXT NOT NULL,
    username TEXT NOT NULL,
    password TEXT NOT NULL,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )
`)

// ==========================
// REGISTER
// ==========================
app.post('/api/register', async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({
      message: 'E-posta ve şifre zorunludur.'
    })
  }

  if (password.length < 8) {
    return res.status(400).json({
      message: 'Şifre en az 8 karakter olmalıdır.'
    })
  }

  try {
    const existingUser = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email)

    if (existingUser) {
      return res.status(409).json({
        message: 'Bu e-posta zaten kayıtlı.'
      })
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    db.prepare(`
      INSERT INTO users (email, password)
      VALUES (?, ?)
    `).run(email, hashedPassword)

    res.status(201).json({
      message: 'Kayıt başarılı!'
    })
  } catch (error) {
    console.error('Kayıt hatası:', error)

    res.status(500).json({
      message: 'Sunucu hatası.'
    })
  }
})

// ==========================
// LOGIN
// ==========================
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({
      message: 'E-posta ve şifre zorunludur.'
    })
  }

  try {
    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email)

    if (!user) {
      return res.status(401).json({
        message: 'E-posta veya şifre hatalı.'
      })
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    )

    if (!passwordMatch) {
      return res.status(401).json({
        message: 'E-posta veya şifre hatalı.'
      })
    }

    res.json({
      message: 'Giriş başarılı!',
      user: {
        id: user.id,
        email: user.email
      }
    })
  } catch (error) {
    console.error('Giriş hatası:', error)

    res.status(500).json({
      message: 'Sunucu hatası.'
    })
  }
})

// ==========================
// ŞİFRELERİ GETİR
// ==========================
app.get('/api/vault/:userId', (req, res) => {
  const { userId } = req.params

  try {
   const items = db
  .prepare(`
    SELECT id, site_name, username, password, note, created_at
    FROM vault_items
    WHERE user_id = ?
    ORDER BY id DESC
  `)
  .all(userId)

const decryptedItems = items.map((item) => {
  try {
    return {
      ...item,
      password: decrypt(item.password)
    }
  } catch (error) {
    console.error(
      `Şifre çözülemedi. ID: ${item.id}`,
      error
    )

    return {
      ...item,
      password: 'Şifre çözülemedi'
    }
  }
})

res.json(decryptedItems)
  } catch (error) {
    console.error('Şifreleri getirme hatası:', error)

    res.status(500).json({
      message: 'Şifreler getirilemedi.'
    })
  }
})

// ==========================
// YENİ ŞİFRE EKLE
// ==========================
app.post('/api/vault', (req, res) => {
  const {
    userId,
    siteName,
    username,
    password,
    note
  } = req.body

  if (!userId || !siteName || !username || !password) {
    return res.status(400).json({
      message: 'Gerekli alanları doldurun.'
    })
  }

  try {
const encryptedPassword = encrypt(password)

const result = db.prepare(`
  INSERT INTO vault_items (
    user_id,
    site_name,
    username,
    password,
    note
  )
  VALUES (?, ?, ?, ?, ?)
`).run(
  userId,
  siteName,
  username,
  encryptedPassword,
  note || ''
)

    res.status(201).json({
      message: 'Şifre başarıyla kaydedildi!',
      id: result.lastInsertRowid
    })
  } catch (error) {
    console.error('Şifre kaydetme hatası:', error)

    res.status(500).json({
      message: 'Şifre kaydedilemedi.'
    })
  }
})

// ==========================
// ŞİFRE GÜNCELLE
// ==========================
app.put('/api/vault/:id', (req, res) => {
  const { id } = req.params
  const {
    userId,
    siteName,
    username,
    password,
    note
  } = req.body

  if (!userId || !siteName || !username || !password) {
    return res.status(400).json({
      message: 'Gerekli alanları doldurun.'
    })
  }

  try {
    const item = db
      .prepare(`
        SELECT id
        FROM vault_items
        WHERE id = ? AND user_id = ?
      `)
      .get(id, userId)

    if (!item) {
      return res.status(404).json({
        message: 'Şifre kaydı bulunamadı.'
      })
    }

    const encryptedPassword = encrypt(password)

    db.prepare(`
      UPDATE vault_items
      SET
        site_name = ?,
        username = ?,
        password = ?,
        note = ?
      WHERE id = ? AND user_id = ?
    `).run(
      siteName,
      username,
      encryptedPassword,
      note || '',
      id,
      userId
    )

    res.json({
      message: 'Şifre başarıyla güncellendi.'
    })
  } catch (error) {
    console.error('Şifre güncelleme hatası:', error)

    res.status(500).json({
      message: 'Şifre güncellenemedi.'
    })
  }
})


// ==========================
// ŞİFRE GÜNCELLE
// ==========================
app.put('/api/vault/:id', (req, res) => {
  const { id } = req.params;
  const { siteName, username, password, note } = req.body;

  if (!siteName || !username || !password) {
    return res.status(400).json({
      message: 'Gerekli alanları doldurun.'
    });
  }

  try {
    const encryptedPassword = encrypt(password);

    const result = db.prepare(`
      UPDATE vault_items
      SET site_name = ?,
          username = ?,
          password = ?,
          note = ?
      WHERE id = ?
    `).run(
      siteName,
      username,
      encryptedPassword,
      note || '',
      id
    );

    if (result.changes === 0) {
      return res.status(404).json({
        message: 'Şifre bulunamadı.'
      });
    }

    res.json({
      message: 'Şifre başarıyla güncellendi.'
    });
  } catch (error) {
    console.error('Güncelleme hatası:', error);

    res.status(500).json({
      message: 'Şifre güncellenemedi.'
    });
  }
});


// ==========================
// ŞİFRE SİL
// ==========================
app.delete('/api/vault/:id', (req, res) => {
  const { id } = req.params

  try {
    db.prepare(`
      DELETE FROM vault_items
      WHERE id = ?
    `).run(id)

    res.json({
      message: 'Şifre silindi.'
    })
  } catch (error) {
    console.error('Silme hatası:', error)

    res.status(500).json({
      message: 'Şifre silinemedi.'
    })
  }
})

// ==========================
// API TEST
// ==========================
app.get('/', (req, res) => {
  res.json({
    message: 'SecureVault API çalışıyor!'
  })
})

// ==========================
// SERVER
// ==========================
app.listen(PORT, () => {
  console.log(`Server http://localhost:${PORT} adresinde çalışıyor`)
})