import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { auth } from './auth.js';
import './login.css';


export default function Login() {
const [email, setEmail] = useState('');
const [password, setPassword] = useState('');
const navigate = useNavigate();


const handleSubmit = (e) => {
e.preventDefault();
// demo: accept any non-empty credentials
if (email && password) {
auth.login('demo-token');
navigate('/dashboard');
} else {
alert('Please enter email and password');
}
};


return (
<div className="login-container">
<form className="login-card" onSubmit={handleSubmit}>
<h2>Sign in</h2>
<input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
<input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
<button type="submit">Login</button>
<p>
Don't have an account? <Link to="/signup">Sign up</Link>
</p>
</form>
</div>
);
}