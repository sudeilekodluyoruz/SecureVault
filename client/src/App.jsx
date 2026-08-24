import { useState } from "react";
import "./App.css";

const API = "http://localhost:5000";

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isRegister, setIsRegister] = useState(false);

  const [user, setUser] = useState(null);
  const [vaultItems, setVaultItems] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [visiblePasswords, setVisiblePasswords] = useState({});

  const [siteName, setSiteName] = useState("");
  const [username, setUsername] = useState("");
  const [vaultPassword, setVaultPassword] = useState("");
  const [note, setNote] = useState("");

  async function loadVault(userId) {
    try {
      const response = await fetch(
        API + "/api/vault/" + userId
      );

      const data = await response.json();

      if (response.ok) {
        setVaultItems(data);
      } else {
        setMessage(
          data.message || "Şifreler alınamadı."
        );
      }
    } catch (error) {
      console.error(error);
      setMessage("Sunucuya bağlanılamadı.");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    const url = isRegister
      ? API + "/api/register"
      : API + "/api/login";

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: email,
          password: password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(
          data.message || "Bir hata oluştu."
        );
        return;
      }

      if (isRegister) {
        setMessage(
          "Kayıt başarılı! Giriş yapabilirsiniz."
        );
        setEmail("");
        setPassword("");
        setIsRegister(false);
        return;
      }

      setUser(data.user);
      setEmail("");
      setPassword("");
      setMessage("Giriş başarılı!");

      await loadVault(data.user.id);
    } catch (error) {
      console.error(error);
      setMessage("Sunucuya bağlanılamadı.");
    }
  }

  async function handleSavePassword(event) {
    event.preventDefault();
    setMessage("");

    if (!user) {
      setMessage("Kullanıcı bulunamadı.");
      return;
    }

    if (!siteName || !username || !vaultPassword) {
      setMessage("Gerekli alanları doldurun.");
      return;
    }

    const url = editItem
      ? API + "/api/vault/" + editItem.id
      : API + "/api/vault";

    const method = editItem ? "PUT" : "POST";

    try {
      const response = await fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userId: user.id,
          siteName: siteName,
          username: username,
          password: vaultPassword,
          note: note
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(
          data.message || "İşlem gerçekleştirilemedi."
        );
        return;
      }

      setMessage(
        editItem
          ? "Şifre başarıyla değiştirildi."
          : "Şifre başarıyla kaydedildi."
      );

      setSiteName("");
      setUsername("");
      setVaultPassword("");
      setNote("");
      setEditItem(null);
      setShowAdd(false);

      await loadVault(user.id);
    } catch (error) {
      console.error(error);
      setMessage("İşlem gerçekleştirilemedi.");
    }
  }

  async function handleDelete(id) {
    try {
      const response = await fetch(
        API + "/api/vault/" + id,
        {
          method: "DELETE"
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(
          data.message || "Şifre silinemedi."
        );
        return;
      }

      setMessage("Şifre silindi.");
      await loadVault(user.id);
    } catch (error) {
      console.error(error);
      setMessage("Şifre silinemedi.");
    }
  }

  async function copyPassword(passwordToCopy) {
    try {
      await navigator.clipboard.writeText(
        passwordToCopy
      );

      setMessage("Şifre panoya kopyalandı.");
    } catch (error) {
      console.error(error);
      setMessage("Şifre kopyalanamadı.");
    }
  }

  function togglePassword(id) {
    setVisiblePasswords(function (previous) {
      return {
        ...previous,
        [id]: !previous[id]
      };
    });
  }

  function generatePassword() {
    const characters =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";

    let newPassword = "";

    for (let i = 0; i < 16; i++) {
      const randomIndex = Math.floor(
        Math.random() * characters.length
      );

      newPassword += characters[randomIndex];
    }

    setVaultPassword(newPassword);
    setMessage("Güçlü şifre oluşturuldu.");
  }

  function startEdit(item) {
    setEditItem(item);
    setSiteName(item.site_name);
    setUsername(item.username);
    setVaultPassword(item.password);
    setNote(item.note || "");
    setShowAdd(true);
    setMessage("");
  }

  function cancelEdit() {
    setEditItem(null);
    setSiteName("");
    setUsername("");
    setVaultPassword("");
    setNote("");
    setShowAdd(false);
    setMessage("");
  }

  function logout() {
    setUser(null);
    setVaultItems([]);
    setVisiblePasswords({});
    setShowAdd(false);
    setEditItem(null);
    setMessage("");
  }

  if (!user) {
    return (
      <div className="app">
        <div className="login-card">

          <div className="logo">
            🔐
          </div>

          <h1>SecureVault</h1>

          <p className="subtitle">
            {isRegister
              ? "Güvenli hesabınızı oluşturun"
              : "Hesaplarınızı güvenle yönetin"}
          </p>

          <form onSubmit={handleSubmit}>

            <div className="form-group">
              <label>E-posta</label>

              <input
                type="email"
                placeholder="ornek@mail.com"
                value={email}
                onChange={function (event) {
                  setEmail(event.target.value);
                }}
                required
              />
            </div>

            <div className="form-group">
              <label>Şifre</label>

              <input
                type="password"
                placeholder="Şifrenizi girin"
                value={password}
                onChange={function (event) {
                  setPassword(event.target.value);
                }}
                required
              />
            </div>

            <button type="submit">
              {isRegister ? "Kayıt Ol" : "Giriş Yap"}
            </button>

          </form>

          {message && (
            <p className="message">
              {message}
            </p>
          )}

          <p className="register">
            {isRegister
              ? "Zaten hesabınız var mı? "
              : "Hesabınız yok mu? "}

            <a
              href="#"
              onClick={function (event) {
                event.preventDefault();
                setIsRegister(!isRegister);
                setMessage("");
              }}
            >
              {isRegister ? "Giriş Yap" : "Kayıt Ol"}
            </a>
          </p>

        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="dashboard-card">

        <div className="dashboard-header">

          <div>
            <div className="logo">
              🔐
            </div>

            <h1>Güvenli Kasa</h1>

            <p className="subtitle">
              Hoş geldin, {user.email}
            </p>
          </div>

          <button
            className="logout-button"
            onClick={logout}
          >
            Çıkış Yap
          </button>

        </div>

        {!showAdd ? (
          <div>

            <div className="vault-header">

              <div>
                <h2>Şifre Kasam</h2>

                <p>
                  Hesaplarınızı güvenli bir şekilde yönetin.
                </p>
              </div>

              <button
                className="add-button"
                onClick={function () {
                  setEditItem(null);
                  setSiteName("");
                  setUsername("");
                  setVaultPassword("");
                  setNote("");
                  setShowAdd(true);
                  setMessage("");
                }}
              >
                + Yeni Şifre
              </button>

            </div>

            {vaultItems.length === 0 ? (
              <div className="empty-vault">

                <div className="empty-icon">
                  🔒
                </div>

                <h3>Hiçbir şifre yok</h3>

                <p>
                  İlk şifrenizi kaydederek güvenli
                  kasanızı oluşturmaya başlayabilirsiniz.
                </p>

                <button
                  className="add-button"
                  onClick={function () {
                    setEditItem(null);
                    setSiteName("");
                    setUsername("");
                    setVaultPassword("");
                    setNote("");
                    setShowAdd(true);
                    setMessage("");
                  }}
                >
                  + İlk Şifremi Ekle
                </button>

              </div>
            ) : (
              <div className="vault-list">

                {vaultItems.map(function (item) {
                  return (
                    <div
                      className="vault-item"
                      key={item.id}
                    >

                      <div>

                        <h3>
                          {item.site_name}
                        </h3>

                        <p>
                          {item.username}
                        </p>

                        <p>
                          🔑{" "}

                          {visiblePasswords[item.id]
                            ? item.password
                            : "••••••••••••"}

                          <button
                            type="button"
                            onClick={function () {
                              togglePassword(item.id);
                            }}
                          >
                            {visiblePasswords[item.id]
                              ? "Gizle"
                              : "Göster"}
                          </button>

                          <button
                            type="button"
                            onClick={function () {
                              copyPassword(
                                item.password
                              );
                            }}
                          >
                            Kopyala
                          </button>

                          <button
                            type="button"
                            onClick={function () {
                              startEdit(item);
                            }}
                          >
                            Değiştir
                          </button>
                        </p>

                        {item.note && (
                          <small>
                            {item.note}
                          </small>
                        )}

                      </div>

                      <button
                        className="delete-button"
                        onClick={function () {
                          handleDelete(item.id);
                        }}
                      >
                        Sil
                      </button>

                    </div>
                  );
                })}

              </div>
            )}

            {message && (
              <p className="message">
                {message}
              </p>
            )}

          </div>
        ) : (
          <div className="password-form-container">

            <div className="vault-header">

              <div>
                <h2>
                  {editItem
                    ? "Şifreyi Değiştir"
                    : "Yeni Şifre Ekle"}
                </h2>

                <p>
                  Hesap bilgilerinizi girin.
                </p>
              </div>

              <button
                className="logout-button"
                onClick={cancelEdit}
              >
                Geri
              </button>

            </div>

            <form onSubmit={handleSavePassword}>

              <div className="form-group">
                <label>
                  Site / Uygulama
                </label>

                <input
                  type="text"
                  placeholder="Örn: Google"
                  value={siteName}
                  onChange={function (event) {
                    setSiteName(event.target.value);
                  }}
                  required
                />
              </div>

              <div className="form-group">
                <label>
                  Kullanıcı adı / E-posta
                </label>

                <input
                  type="text"
                  placeholder="test@example.com"
                  value={username}
                  onChange={function (event) {
                    setUsername(event.target.value);
                  }}
                  required
                />
              </div>

              <div className="form-group">
                <label>Şifre</label>

                <input
                  type="text"
                  placeholder="Hesap şifresi"
                  value={vaultPassword}
                  onChange={function (event) {
                    setVaultPassword(event.target.value);
                  }}
                  required
                />

                <button
                  type="button"
                  onClick={generatePassword}
                >
                  🔑 Güçlü Şifre Oluştur
                </button>
              </div>

              <div className="form-group">
                <label>Not</label>

                <textarea
                  placeholder="İsteğe bağlı not..."
                  value={note}
                  onChange={function (event) {
                    setNote(event.target.value);
                  }}
                />
              </div>

              <button type="submit">
                {editItem
                  ? "Değişiklikleri Kaydet"
                  : "Şifreyi Kaydet"}
              </button>

            </form>

            {message && (
              <p className="message">
                {message}
              </p>
            )}

          </div>
        )}

      </div>
    </div>
  );
}

export default App;