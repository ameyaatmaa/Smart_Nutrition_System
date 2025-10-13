import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiUser, FiMail, FiLock } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import InputField from '../components/InputField';
import Button from '../components/Button';

const Signup = ({ showToast }) => {
  const navigate = useNavigate();
  const { signup, confirmSignUp, login } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    gender: '',
    age: '',
    weight: '',
    height: '',
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  // Email confirmation state
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState('');
  const [confirmationCode, setConfirmationCode] = useState('');
  const [confirmationError, setConfirmationError] = useState('');

  // Validate form
  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.email) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Email is invalid';
    if (!formData.password) newErrors.password = 'Password is required';
    else if (formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
    if (!formData.gender) newErrors.gender = 'Gender is required';
    if (!formData.age) newErrors.age = 'Age is required';
    else if (formData.age < 13 || formData.age > 120) newErrors.age = 'Age must be between 13 and 120';
    if (!formData.weight) newErrors.weight = 'Weight is required';
    else if (formData.weight < 30 || formData.weight > 300) newErrors.weight = 'Weight must be between 30 and 300 kg';
    if (!formData.height) newErrors.height = 'Height is required';
    else if (formData.height < 100 || formData.height > 250) newErrors.height = 'Height must be between 100 and 250 cm';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Call Lambda via API Gateway to create DynamoDB entry
  const callLambdaSignup = async (userId) => {
    const profileData = {
      // name: formData.name,
      // age: parseInt(formData.age),
      // gender: formData.gender,
      // weight: parseFloat(formData.weight),
      // height: parseFloat(formData.height),
      activityLevel: '',
      bloodPressure: '',
      bloodSugar: '',
      sleepHours: '',
      smokes: ''
    };

    try {
      const res = await fetch(`${process.env.REACT_APP_LAMBDA_API_URL}/user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'signup',
          user_id: userId,
          profile: profileData,
        }),
      });
      const data = await res.json();
      console.log('DynamoDB entry created:', data);
    } catch (err) {
      console.error('Error creating DynamoDB entry:', err);
      showToast('Failed to create user profile in database', 'error');
    }
  };

  // Handle signup form submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      const attributes = {
        name: formData.name,
        gender: formData.gender,
        'custom:age': formData.age,
        'custom:weight': formData.weight,
        'custom:height': formData.height,
      };

      const result = await signup(formData.email, formData.password, attributes);
      if (result.success) {
        setNeedsConfirmation(true);
        setConfirmationEmail(formData.email);
        showToast('Check your email for the confirmation code.', 'info');

      } else {
        showToast(result.error || 'Signup failed', 'error');
      }
    } catch {
      showToast('An error occurred during signup', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Handle confirmation code submit
  const handleConfirm = async (e) => {
    e.preventDefault();
    setLoading(true);
    setConfirmationError('');

    try {
      const result = await confirmSignUp(confirmationEmail, confirmationCode);
      if (result.success) {
        const loginResult = await login(confirmationEmail, formData.password);
        if (loginResult.success) {
          showToast('Account confirmed and logged in!', 'success');
          navigate('/dashboard');
        } else {
          showToast('Account confirmed! Please log in.', 'success');
          navigate('/login');
        }
      } else {
        setConfirmationError(result.error || 'Confirmation failed');
      }
    } catch {
      setConfirmationError('An error occurred during confirmation');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: undefined }));
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="max-w-2xl w-full">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="glass-effect rounded-2xl p-8"
        >
          {!needsConfirmation ? (
            <>
              {/* Header */}
              <div className="text-center mb-8">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                  className="w-16 h-16 bg-gradient-to-r from-accent-purple to-accent-pink rounded-full flex items-center justify-center mx-auto mb-4"
                >
                  <span className="text-white font-bold text-xl">IN</span>
                </motion.div>
                <h1 className="text-3xl font-bold text-white mb-2">Create Account</h1>
                <p className="text-white/70">Join Smart Nutrition and start your health journey</p>
              </div>

              {/* Signup Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <InputField
                    label="Full Name"
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    error={errors.name}
                    required
                    icon={<FiUser size={20} />}
                  />
                  <InputField
                    label="Email Address"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    error={errors.email}
                    required
                    icon={<FiMail size={20} />}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <InputField
                    label="Password"
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    error={errors.password}
                    required
                    icon={<FiLock size={20} />}
                  />
                  <InputField
                    label="Confirm Password"
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    error={errors.confirmPassword}
                    required
                    icon={<FiLock size={20} />}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">
                      Gender <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      className="w-full px-4 py-3 bg-dark-800 border border-dark-600 rounded-lg text-white"
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    {errors.gender && <p className="text-red-500 text-sm mt-1">{errors.gender}</p>}
                  </div>
                  <InputField
                    label="Age (years)"
                    type="number"
                    name="age"
                    value={formData.age}
                    onChange={handleChange}
                    error={errors.age}
                    required
                    min="13"
                    max="120"
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <InputField
                    label="Weight (kg)"
                    type="number"
                    name="weight"
                    value={formData.weight}
                    onChange={handleChange}
                    error={errors.weight}
                    required
                    min="30"
                    max="300"
                    step="0.1"
                  />
                  <InputField
                    label="Height (cm)"
                    type="number"
                    name="height"
                    value={formData.height}
                    onChange={handleChange}
                    error={errors.height}
                    required
                    min="100"
                    max="250"
                    step="0.1"
                  />
                </div>

                <Button type="submit" className="w-full" loading={loading}>
                  Create Account
                </Button>
              </form>
            </>
          ) : (
            <form onSubmit={handleConfirm} className="space-y-6">
              <h2 className="text-xl font-bold text-white mb-4">Confirm Your Email</h2>
              <p className="text-white/70 mb-4">
                Enter the 6-digit code sent to <span className="font-semibold">{confirmationEmail}</span>
              </p>
              <InputField
                label="Confirmation Code"
                type="text"
                name="confirmationCode"
                value={confirmationCode}
                onChange={e => setConfirmationCode(e.target.value)}
                error={confirmationError}
                required
              />
              <Button type="submit" className="w-full" loading={loading}>
                Confirm Account
              </Button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Signup;
