import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {Amplify} from 'aws-amplify';
import App from './App';
import {isDev} from './api';
import './style.css';

const userPoolId = import.meta.env.VITE_COGNITO_USER_POOL_ID?.trim();
const userPoolClientId = import.meta.env.VITE_COGNITO_CLIENT_ID?.trim();
const root = createRoot(document.getElementById('root')!);

if (!isDev && (!userPoolId || !userPoolClientId)) {
  root.render(
    <main className="container">
      <h1>EduPath</h1>
      <p role="alert">Authentication setup is incomplete. Set VITE_COGNITO_USER_POOL_ID and VITE_COGNITO_CLIENT_ID in the frontend environment, then restart or rebuild the app.</p>
      {import.meta.env.DEV && <p>For local testing, copy .env.example to .env in EduPath.Web.React and restart Vite.</p>}
    </main>,
  );
} else {
  if (!isDev) {
    Amplify.configure({Auth: {Cognito: {userPoolId, userPoolClientId}}});
  }
  root.render(<React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>);
}
