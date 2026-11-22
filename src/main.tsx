import React from 'react';import{createRoot}from'react-dom/client';import {BrowserRouter}from'react-router-dom';import App from './App';import './style.css';
import {Amplify} from 'aws-amplify';
if(import.meta.env.VITE_COGNITO_USER_POOL_ID&&import.meta.env.VITE_COGNITO_CLIENT_ID){
 Amplify.configure({Auth:{Cognito:{userPoolId:import.meta.env.VITE_COGNITO_USER_POOL_ID,userPoolClientId:import.meta.env.VITE_COGNITO_CLIENT_ID}}});
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter><App/></BrowserRouter></React.StrictMode>);
