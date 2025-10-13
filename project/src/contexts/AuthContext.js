// src/contexts/AuthContext.js
import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
  CognitoUserAttribute
} from 'amazon-cognito-identity-js';

const AuthContext = createContext();

const {
  REACT_APP_COGNITO_USER_POOL_ID,
  REACT_APP_COGNITO_CLIENT_ID,
  REACT_APP_API_PROFILE_URL,
  REACT_APP_AWS_REGION
} = process.env;

const poolData = {
  UserPoolId: REACT_APP_COGNITO_USER_POOL_ID,
  ClientId: REACT_APP_COGNITO_CLIENT_ID,
};
const userPool = new CognitoUserPool(poolData);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cognitoUser = userPool.getCurrentUser();
    if (cognitoUser) {
      cognitoUser.getSession(async (err, session) => {
        if (err || !session || !session.isValid()) {
          setUser(null);
          setLoading(false);
        } else {
          cognitoUser.getUserAttributes(async (errAttr, attributes) => {
            if (errAttr) {
              setUser(null);
              setLoading(false);
            } else {
              const userData = {};
              attributes.forEach(attr => {
                const key = attr.getName();
                const value = attr.getValue();
                if (key === 'custom:age') userData.age = value;
                else if (key === 'name') userData.name = value;
                else if (key === 'gender') userData.gender = value;
                else if (key === 'custom:height') userData.height = value;
                else if (key === 'custom:weight') userData.weight = value;
              });

              try {
                const response = await fetch(REACT_APP_API_PROFILE_URL, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'getProfile',
                    user_id: cognitoUser.getUsername()
                  }),
                });
                const dynamoData = await response.json();
                setUser({ ...userData, ...dynamoData });
              } catch (dynamoError) {
                console.error('Error fetching DynamoDB profile:', dynamoError);
                setUser(userData);
              } finally {
                setLoading(false);
              }
            }
          });
        }
      });
    } else {
      setUser(null);
      setLoading(false);
    }
  }, []);

  const login = (email, password) =>
    new Promise((resolve) => {
      const cognitoUser = new CognitoUser({ Username: email, Pool: userPool });
      const authDetails = new AuthenticationDetails({ Username: email, Password: password });

      cognitoUser.authenticateUser(authDetails, {
        onSuccess: async () => {
          cognitoUser.getUserAttributes(async (err, attributes) => {
            if (err) {
              setUser(null);
              resolve({ success: false, error: err.message || err });
            } else {
              const userData = {};
              attributes.forEach(attr => {
                const key = attr.getName();
                const value = attr.getValue();
                if (key === 'custom:age') userData.age = value;
                else if (key === 'name') userData.name = value;
                else if (key === 'gender') userData.gender = value;
                else if (key === 'custom:height') userData.height = value;
                else if (key === 'custom:weight') userData.weight = value;
              });

              try {
                const response = await fetch(REACT_APP_API_PROFILE_URL, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'getProfile',
                    user_id: cognitoUser.getUsername()
                  }),
                });
                const dynamoData = await response.json();
                const fullUser = { ...userData, ...dynamoData };
                setUser(fullUser);
                resolve({ success: true, user: fullUser });
              } catch (dynamoError) {
                console.error('Error fetching DynamoDB profile:', dynamoError);
                setUser(userData);
                resolve({ success: true, user: userData });
              }
            }
          });
        },
        onFailure: (err) => {
          setUser(null);
          resolve({ success: false, error: err.message || err });
        },
      });
    });

  const signup = (email, password, attributes = {}) =>
    new Promise((resolve) => {
      const attributeList = Object.entries(attributes).map(
        ([Name, Value]) => new CognitoUserAttribute({ Name, Value })
      );
      userPool.signUp(email, password, attributeList, null, (err, result) => {
        if (err) resolve({ success: false, error: err.message || err });
        else resolve({ success: true, userSub: result.userSub });
      });
    });

  const confirmSignUp = (email, code) =>
    new Promise((resolve) => {
      const cognitoUser = new CognitoUser({ Username: email, Pool: userPool });
      cognitoUser.confirmRegistration(code, true, (err) => {
        if (err) resolve({ success: false, error: err.message || err });
        else resolve({ success: true });
      });
    });

  const logout = () => {
    const cognitoUser = userPool.getCurrentUser();
    if (cognitoUser) cognitoUser.signOut();
    setUser(null);
  };

  const updateUser = async (attributes) => {
    try {
      const cognitoUser = userPool.getCurrentUser();
      if (!cognitoUser) throw new Error('No user logged in');

      const allowedCognitoAttributes = ['name', 'gender', 'custom:age', 'custom:height', 'custom:weight'];
      const cognitoAttributes = [];

      allowedCognitoAttributes.forEach((key) => {
        if (attributes[key] !== undefined) {
          const value = key === 'custom:age' ? attributes[key].toString() : attributes[key];
          cognitoAttributes.push(new CognitoUserAttribute({ Name: key, Value: value }));
        }
      });

      if (cognitoAttributes.length > 0) {
        await new Promise((resolve, reject) => {
          cognitoUser.getSession((err, session) => {
            if (err) return reject(err);
            cognitoUser.updateAttributes(cognitoAttributes, (err2) => {
              if (err2) reject(err2);
              else resolve(true);
            });
          });
        });
      }

      setUser(prev => ({ ...prev, ...attributes }));

      const dynamoProfile = { ...attributes };
      allowedCognitoAttributes.forEach(key => delete dynamoProfile[key]);

      if (Object.keys(dynamoProfile).length > 0) {
        const response = await fetch(REACT_APP_API_PROFILE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'updateProfile',
            user_id: cognitoUser.getUsername(),
            profile: dynamoProfile
          }),
        });
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`DynamoDB update failed: ${errorText}`);
        }
      }

      return { success: true };
    } catch (error) {
      console.error('updateUser error:', error);
      return { success: false, error };
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, confirmSignUp, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};
