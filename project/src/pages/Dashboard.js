// src/pages/Dashboard.js
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { FiEdit3, FiSave, FiX, FiTarget, FiAlertTriangle, FiUser, FiHeart } from "react-icons/fi";
import { useAuth } from "../contexts/AuthContext";
import {
  calculateBMI,
  getBMICategory,
  calculateBMR,
  calculateTDEE,
  calculateMacros,
} from "../utils/nutritionCalculations";
import Button from "../components/Button";
import InputField from "../components/InputField";
import Card from "../components/Card";


// ADD THIS COMPONENT HERE (after imports, before Dashboard component)
const DietPlanDisplay = ({ aiDietPlan }) => {
  const { daily_summary, diet_plan, user_profile, health_recommendations } = aiDietPlan;

  const MealCard = ({ mealName, mealData }) => (
    <div className="bg-gradient-to-br from-slate-800/50 to-slate-900/50 border border-slate-700/50 rounded-xl p-6 backdrop-blur-sm">
      <div className="flex justify-between items-center mb-4">
        <h4 className="text-xl font-semibold text-white capitalize">{mealName}</h4>
        <div className="text-sm text-green-400 bg-green-500/20 px-3 py-1 rounded-full">
          {Math.round(mealData.avg_compatibility)}% Compatible
        </div>
      </div>
      
      <div className="space-y-3 mb-4">
        {mealData.foods.map((food, index) => (
          <div key={index} className="flex justify-between items-center p-3 bg-slate-700/30 rounded-lg">
            <div className="flex-1">
              <h5 className="text-white font-medium">{food.food_name}</h5>
              <div className="flex items-center space-x-4 text-sm text-slate-300 mt-1">
                <span>{Math.round(food.energy_kcal)} kcal</span>
                <span className="text-green-400">
                  {Math.round(food.compatibility_score)}% match
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      <div className="text-right text-lg font-semibold text-blue-400">
        Total: {Math.round(mealData.total_calories)} kcal
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Daily Summary */}
      <div className="bg-gradient-to-r from-blue-600/20 to-purple-600/20 border border-blue-500/30 rounded-2xl p-6">
        <h3 className="text-2xl font-bold text-white mb-4">Daily Summary</h3>
        <div className="grid grid-cols-2 gap-6">
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-400 mb-1">
              {daily_summary.meals_count}
            </div>
            <div className="text-slate-300">Meals</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-400 mb-1">
              {Math.round(daily_summary.total_calories)}
            </div>
            <div className="text-slate-300">Total Calories</div>
          </div>
        </div>
      </div>

      {/* User Profile */}
      <div className="bg-gradient-to-r from-slate-800/50 to-slate-900/50 border border-slate-700/50 rounded-2xl p-6">
        <h3 className="text-xl font-bold text-white mb-4 flex items-center">
          <FiUser className="mr-2" /> Your Profile
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="text-center p-3 bg-slate-700/30 rounded-lg">
            <div className="text-white font-semibold">{user_profile.age}</div>
            <div className="text-slate-300">Age</div>
          </div>
          <div className="text-center p-3 bg-slate-700/30 rounded-lg">
            <div className="text-white font-semibold">{user_profile.bmi.toFixed(1)}</div>
            <div className="text-slate-300">BMI</div>
            <div className="text-xs text-green-400 mt-1">{user_profile.bmi_category}</div>
          </div>
          <div className="text-center p-3 bg-slate-700/30 rounded-lg">
            <div className="text-white font-semibold">{user_profile.sleep_hours}h</div>
            <div className="text-slate-300">Sleep</div>
          </div>
          <div className="text-center p-3 bg-slate-700/30 rounded-lg">
            <div className="text-white font-semibold capitalize">{user_profile.activity_index}</div>
            <div className="text-slate-300">Activity</div>
          </div>
        </div>
      </div>

      {/* Meals */}
      <div className="space-y-4">
        <h3 className="text-2xl font-bold text-white">Your Meal Plan</h3>
        <div className="grid gap-4">
          {Object.entries(diet_plan).map(([mealName, mealData]) => (
            <MealCard key={mealName} mealName={mealName} mealData={mealData} />
          ))}
        </div>
      </div>

      {/* Health Recommendations */}
{health_recommendations && health_recommendations.length > 0 && (
  <div className="bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-500/30 rounded-2xl p-6">
    <h3 className="text-xl font-bold text-white mb-4 flex items-center">
      <FiHeart className="mr-2" /> Health Recommendations
    </h3>
    <ul className="space-y-2">
      {health_recommendations.map((rec, index) => (
        <li key={index} className="text-slate-200 flex items-start">
          <span className="w-2 h-2 bg-green-400 rounded-full mt-2 mr-3 flex-shrink-0"></span>
          {/* Fix: Check if rec is an object or string */}
          {typeof rec === 'string' ? rec : rec.message || rec.title || JSON.stringify(rec)}
        </li>
      ))}
    </ul>
  </div>
)}
    </div>
  );
};

const Dashboard = ({ showToast }) => {
  const { user, updateUser } = useAuth();
  console.log('Current user data:', user);
console.log('Height:', user?.height);
console.log('Weight:', user?.weight);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    name: "",
    age: "",
    gender: "",
    weight: "",
    height: "",
    activityLevel: "",
    bloodPressure: "",
    bloodSugar: "",
    sleepHours: "",
    smokes: "",
  });
  const [loading, setLoading] = useState(false);
  const [aiDietPlan, setAiDietPlan] = useState(null);
  const [loadingDietPlan, setLoadingDietPlan] = useState(false);
  const [hasRequiredHealthMetrics, setHasRequiredHealthMetrics] = useState(false);

  const activityLevels = [
    { value: "sedentary", label: "Sedentary (Little or no exercise)" },
    { value: "lightly", label: "Lightly Active (1-3 days/week)" },
    { value: "moderate", label: "Moderately Active (3-5 days/week)" },
    { value: "active", label: "Very Active (6-7 days/week)" },
    { value: "very", label: "Extremely Active (Physical job + heavy exercise)" },
  ];

  // Populate editData from user
  useEffect(() => {
    if (user) {
      setEditData(prev => ({
        ...prev,
        name: user.name || "",
        age: user.age || "",
        gender: user.gender || "",
        weight: user.weight || "",
        height: user.height || "",
        activityLevel: user.activityLevel || "",
        bloodPressure: user.bloodPressure || "",
        bloodSugar: user.bloodSugar || "",
        sleepHours: user.sleepHours || "",
        smokes: user.smokes ?? "",
      }));

      // Check if all required health metrics are present
      const requiredFields = [
        "name", "age", "gender", "weight", "height",
        "activityLevel", "bloodPressure", "bloodSugar", "sleepHours", "smokes"
      ];
      const allFieldsSet = requiredFields.every(
        (field) => user[field] !== "" && user[field] !== null && user[field] !== undefined
      );
      setHasRequiredHealthMetrics(allFieldsSet);
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setEditData(prev => ({ ...prev, [name]: value || "" }));
  };

  const handleSave = async () => {
    const requiredFields = [
      "name", "age", "gender", "weight", "height",
      "activityLevel", "bloodPressure", "bloodSugar", "sleepHours", "smokes"
    ];
    const allFilled = requiredFields.every(field => editData[field] !== "" && editData[field] !== null);
    if (!allFilled) {
      showToast("Please fill in all required fields", "error");
      return;
    }

    setLoading(true);
    try {
      const result = await updateUser(editData);
      if (result?.success) {
        setIsEditing(false);
        showToast("Profile updated successfully!", "success");
        setAiDietPlan(null);
        setHasRequiredHealthMetrics(true);
      } else {
        showToast(result?.error || "Failed to update profile", "error");
      }
    } catch (error) {
      showToast(`Failed to update profile: ${error.message}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setEditData({
      name: user?.name || "",
      age: user?.age || "",
      gender: user?.gender || "",
      weight: user?.weight || "",
      height: user?.height || "",
      activityLevel: user?.activityLevel || "",
      bloodPressure: user?.bloodPressure || "",
      bloodSugar: user?.bloodSugar || "",
      sleepHours: user?.sleepHours || "",
      smokes: user?.smokes ?? "",
    });
    setIsEditing(false);
  };

  const generateAIDietPlan = async () => {
    if (!hasRequiredHealthMetrics) {
      showToast("Please fill out all required health metrics first.", "warning");
      setIsEditing(true);
      return;
    }
    setLoadingDietPlan(true);
    try {
      const payload = {
        age: parseInt(user.age),
        height_cm: parseFloat(user.height),
        weight_kg: parseFloat(user.weight),
        gender: user.gender,
        blood_sugar_level: parseFloat(user.bloodSugar),
        sleep_hours: parseFloat(user.sleepHours),
        activity_index: user.activityLevel,
        blood_pressure: parseFloat(user.bloodPressure),
        smokes: parseInt(user.smokes),
      };
      

      const response = await fetch("http://127.0.0.1:5000/predict_diet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      const dietPlan = await response.json();
      setAiDietPlan(dietPlan);
      showToast("AI Diet Plan generated successfully!", "success");
    } catch (error) {
      showToast(`Failed to generate diet plan: ${error.message}`, "error");
      console.error(error);
    } finally {
      setLoadingDietPlan(false);
    }
  };

  if (!user) {
    return <div className="min-h-screen bg-dark-950 flex items-center justify-center text-white">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-dark-950 py-8 px-4">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-12">
          <div className="premium-glass rounded-3xl p-8 mb-8">
            <h1 className="text-5xl font-black text-white mb-4">
              Welcome back, <span >{user?.name || "User"}</span>!
            </h1>
            <p className="text-2xl text-white/80 font-light">
              Your personalized nutrition intelligence dashboard
            </p>
          </div>
        </motion.div>

        {/* Health Metrics Warning */}
        {!hasRequiredHealthMetrics && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-8">
            <div className="bg-gradient-to-r from-red-500/20 to-orange-500/20 border border-red-500/30 rounded-2xl p-6">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-red-500/20 rounded-full flex items-center justify-center">
                  <FiAlertTriangle className="text-red-400" size={24} />
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-red-400 mb-2">
                    Required Health Metrics Missing
                  </h3>
                  <p className="text-white/80 mb-4">
                    Complete all required health metrics below.
                  </p>
                  <Button onClick={() => setIsEditing(true)} className="bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600">
                    <FiEdit3 className="mr-2" /> Complete Profile
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Profile */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 glass-effect rounded-2xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-semibold text-white">Profile Information</h2>
            <Button variant={isEditing ? "secondary" : "outline"} onClick={() => isEditing ? handleCancel() : setIsEditing(true)}>
              {isEditing ? <FiX className="mr-2" /> : <FiEdit3 className="mr-2" />}
              {isEditing ? "Cancel" : "Edit"}
            </Button>
          </div>

          {/* Editable Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 text-white/80">
            <InputField label="Name" name="name" value={editData.name || ""} onChange={handleChange} disabled={!isEditing} />
            <InputField label="Age" name="age" type="number" value={editData.age || ""} onChange={handleChange} disabled={!isEditing} />
            <InputField label="Gender" name="gender" value={editData.gender || ""} onChange={handleChange} disabled={!isEditing} />
            <InputField label="Weight (kg)" name="weight" type="number" value={editData.weight || ""} onChange={handleChange} disabled={!isEditing} />
            <InputField label="Height (cm)" name="height" type="number" value={editData.height || ""} onChange={handleChange} disabled={!isEditing} />
          </div>

          {/* Health Metrics Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col text-white/80">
              Activity Level
              <select name="activityLevel" value={editData.activityLevel || ""} onChange={handleChange} disabled={!isEditing} className="mt-1 p-2 rounded bg-dark-800 text-white">
                <option value="">Select activity level</option>
                {activityLevels.map(lvl => <option key={lvl.value} value={lvl.value}>{lvl.label}</option>)}
              </select>
            </label>
            <InputField label="Blood Pressure" name="bloodPressure" value={editData.bloodPressure || ""} onChange={handleChange} disabled={!isEditing} />
            <InputField label="Blood Sugar" name="bloodSugar" value={editData.bloodSugar || ""} onChange={handleChange} disabled={!isEditing} />
            <InputField label="Sleep Hours" name="sleepHours" value={editData.sleepHours || ""} onChange={handleChange} disabled={!isEditing} />
            <label className="flex flex-col text-white/80">
              Smokes
              <select name="smokes" value={editData.smokes ?? ""} onChange={handleChange} disabled={!isEditing} className="mt-1 p-2 rounded bg-dark-800 text-white">
                <option value="">Select</option>
                <option value={0}>No</option>
                <option value={1}>Yes</option>
              </select>
            </label>
          </div>

          {isEditing && (
            <div className="mt-6 flex space-x-4">
              <Button onClick={handleSave} loading={loading}><FiSave className="mr-2" />Save</Button>
              <Button variant="secondary" onClick={handleCancel}><FiX className="mr-2" />Cancel</Button>
            </div>
          )}
        </motion.div>

        {/* Generate AI Diet Plan */}
        <Button onClick={generateAIDietPlan} loading={loadingDietPlan} className="w-full mb-6">
          <FiTarget className="mr-2" /> Generate AI Diet Plan
        </Button>

        {aiDietPlan && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="glass-effect rounded-2xl p-6"
          >
          <DietPlanDisplay aiDietPlan={aiDietPlan} />
          </motion.div>
)}
      </div>
    </div>
  );
};

export default Dashboard;
