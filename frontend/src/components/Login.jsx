import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import '../styles/login.css';

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { t, errorMessage } = useLanguage();
  const { setToken } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await api.post("/user/login", {
        username,
        password,
      });

      setToken(response.data.token);
      navigate("/dashboard");
    } catch (err) {
      setError(errorMessage(err, 'errorLogin'));
    }
  };

  return (
    <div className="login-container">
      <h2>{t('login')}</h2>
      {error && <p className="error-message">{error}</p>}
      <form onSubmit={handleSubmit} className="login-form">
        <div className="form-group">
          <label htmlFor="username">{t('username')}</label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">{t('password')}</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        <button type="submit" className="login-button">
          {t('login')}
        </button>
      </form>
    </div>
  );
}

export default Login;
