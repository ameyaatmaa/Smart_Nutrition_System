import pandas as pd
import numpy as np
import joblib
from flask import Flask, request, jsonify
from flask_cors import CORS
from sklearn.preprocessing import OneHotEncoder
import random
import os

app = Flask(__name__)
CORS(app)

model_pipeline = None
food_df = None
user_df = None

# Helper function to calculate BMI
def calculate_bmi(height_cm, weight_kg):
    """
    Calculates BMI given height in cm and weight in kg.
    """
    if not height_cm or height_cm <= 0:
        return 0
    height_m = height_cm / 100
    return weight_kg / (height_m ** 2)

# Helper function for getting BMI category for recommendations
def get_bmi_category(bmi):
    if bmi < 18.5:
        return "Underweight"
    elif 18.5 <= bmi < 25:
        return "Normal"
    elif 25 <= bmi < 30:
        return "Overweight"
    else:
        return "Obese"

# Load the trained model and preprocessor
def load_model():
    """
    Loads the trained machine learning model pipeline.
    """
    global model_pipeline, food_df, user_df
    try:
        # Check if model file exists
        if os.path.exists('diet_model_pipeline.pkl'):
            model_pipeline = joblib.load('diet_model_pipeline.pkl')
            print("Model pipeline loaded successfully.")
        else:
            print("Model file 'diet_model_pipeline.pkl' not found. Creating mock model...")
            model_pipeline = None
        
        # Load food data
        if os.path.exists('cleaned_food_data.csv'):
            food_df = pd.read_csv('cleaned_food_data.csv').fillna('Unknown')
            print("Food data loaded successfully.")
        else:
            print("Food data file not found. Creating mock data...")
            # Create mock food data
            food_df = create_mock_food_data()
        
        # Load user data
        if os.path.exists('cleaned_user_data.csv'):
            user_df = pd.read_csv('cleaned_user_data.csv').fillna('Unknown')
            print("User data loaded successfully.")
        else:
            print("User data file not found. Creating mock data...")
            user_df = create_mock_user_data()
            
    except Exception as e:
        print(f"An error occurred while loading data: {e}")
        # Create mock data as fallback
        food_df = create_mock_food_data()
        user_df = create_mock_user_data()
        model_pipeline = None

def create_mock_food_data():
    """Create mock food data for testing"""
    foods = [
        {'food_name': 'Oatmeal', 'energy_kcal': 150, 'meal_type': 'breakfast'},
        {'food_name': 'Greek Yogurt', 'energy_kcal': 100, 'meal_type': 'breakfast'},
        {'food_name': 'Banana', 'energy_kcal': 89, 'meal_type': 'snack'},
        {'food_name': 'Grilled Chicken', 'energy_kcal': 231, 'meal_type': 'lunch'},
        {'food_name': 'Brown Rice', 'energy_kcal': 216, 'meal_type': 'lunch'},
        {'food_name': 'Broccoli', 'energy_kcal': 34, 'meal_type': 'lunch'},
        {'food_name': 'Salmon', 'energy_kcal': 208, 'meal_type': 'dinner'},
        {'food_name': 'Quinoa', 'energy_kcal': 222, 'meal_type': 'dinner'},
        {'food_name': 'Spinach Salad', 'energy_kcal': 23, 'meal_type': 'dinner'},
        {'food_name': 'Apple', 'energy_kcal': 52, 'meal_type': 'snack'},
    ]
    return pd.DataFrame(foods)

def create_mock_user_data():
    """Create mock user data for testing"""
    return pd.DataFrame([{'id': 1, 'name': 'Mock User'}])

@app.route('/')
def home():
    return jsonify({'message': 'Diet recommendation API is running!'})

@app.route('/health')
def health_check():
    return jsonify({
        'status': 'healthy',
        'model_loaded': model_pipeline is not None,
        'food_data_loaded': food_df is not None,
        'food_data_rows': len(food_df) if food_df is not None else 0
    })

@app.route('/update_profile', methods=['POST'])
def update_profile():
    try:
        profile_data = request.json
        # In a real application, you would save this to a database
        # For now, just return success
        return jsonify({'success': True, 'message': 'Profile updated successfully'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/predict_diet', methods=['POST'])
def predict_diet():
    try:
        user_data = request.json
        print(f"Received user data: {user_data}")

        # Prepare user profile for the diet plan
        user_profile = {
            'age': user_data.get('age'),
            'gender': user_data.get('gender'),
            'weight_kg': user_data.get('weight_kg'),
            'height_cm': user_data.get('height_cm'),
            'blood_sugar_level': user_data.get('blood_sugar_level'),
            'blood_pressure': user_data.get('blood_pressure'),
            'sleep_hours': user_data.get('sleep_hours'),
            'smokes': user_data.get('smokes'),
            'activity_index': user_data.get('activity_index'),
            'bmi': calculate_bmi(user_data.get('height_cm'), user_data.get('weight_kg')),
            'bmi_category': get_bmi_category(calculate_bmi(user_data.get('height_cm'), user_data.get('weight_kg')))
        }
        
        # Create a daily diet plan
        staples = food_df[food_df['food_category'] == 'staple']
        lentils = food_df[food_df['food_category'] == 'lentil']
        curries = food_df[food_df['food_category'] == 'curry']
        desserts = food_df[food_df['food_category'] == 'dessert']
        sides = food_df[food_df['food_category'] == 'side']
        others = food_df[food_df['food_category'] == 'other']
        
        print(f"Food categories: Staples={len(staples)}, Lentils={len(lentils)}, Curries={len(curries)}, Desserts={len(desserts)}, Sides={len(sides)}")
        
        diet_plan = {}
        daily_total_calories = 0
        
        # Generate meals with specific combinations
        meals = {
            'breakfast': {
                'categories': [staples, others],  # 2 items
                'count': 2
            },
            'lunch': {
                'categories': [staples, lentils, curries, desserts],  # 4 items
                'count': 4
            },
            'dinner': {
                'categories': [staples, curries, desserts, sides],  # 4 items  
                'count': 4
            },
            'snack': {
                'categories': [desserts, others],  # 2 items
                'count': 2
            }
        }
        
        for meal_name, meal_config in meals.items():
            meal_foods = []
            meal_calories = 0
            compatibility_scores = []
            
            for category_df in meal_config['categories']:
                if not category_df.empty:
                    # Sample one food from each category
                    selected_food = category_df.sample(n=1).iloc[0]
                    compatibility_score = random.uniform(70, 95)  # Mock compatibility
                    
                    meal_foods.append({
                        'food_name': selected_food['food_name'],
                        'energy_kcal': selected_food['energy_kcal'],
                        'compatibility_score': compatibility_score
                    })
                    meal_calories += selected_food['energy_kcal']
                    compatibility_scores.append(compatibility_score)
            
            # Fill with random foods if we don't have enough categories
            while len(meal_foods) < meal_config['count'] and not food_df.empty:
                random_food = food_df.sample(n=1).iloc[0]
                compatibility_score = random.uniform(70, 95)
                
                meal_foods.append({
                    'food_name': random_food['food_name'],
                    'energy_kcal': random_food['energy_kcal'],
                    'compatibility_score': compatibility_score
                })
                meal_calories += random_food['energy_kcal']
                compatibility_scores.append(compatibility_score)
            
            daily_total_calories += meal_calories
            avg_compatibility = np.mean(compatibility_scores) if compatibility_scores else 0
            
            diet_plan[meal_name] = {
                'foods': meal_foods,
                'total_calories': round(meal_calories, 2),
                'avg_compatibility': round(avg_compatibility, 2)
            }
        
        # Generate health recommendations (simplified to strings)
        recommendations = []
        if user_profile['blood_sugar_level'] and user_profile['blood_sugar_level'] > 100:
            recommendations.append("Consider reducing intake of high-sugar foods and simple carbohydrates.")
        if user_profile['blood_pressure'] and user_profile['blood_pressure'] > 140:
            recommendations.append("Focus on reducing sodium intake and saturated fats.")
        if user_profile['bmi'] >= 25:
            recommendations.append(f"Your BMI is in the {user_profile['bmi_category']} range. Consider managing calorie intake.")
        if user_profile['smokes'] == 1:
            recommendations.append("Smoking affects health. Consider consulting a healthcare professional.")
        
        response = {
            'user_profile': user_profile,
            'daily_summary': {
                'total_calories': round(daily_total_calories, 2),
                'meals_count': len(diet_plan)
            },
            'diet_plan': diet_plan,
            'health_recommendations': recommendations
        }
        
        return jsonify(response)
    
    except Exception as e:
        print(f"Error during diet plan generation: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'An unexpected error occurred: {str(e)}'}), 500
    
    except Exception as e:
        print(f"Error during diet plan generation: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'An unexpected error occurred: {str(e)}'}), 500

if __name__ == '__main__':
    load_model()
    print("Starting Flask server...")
    app.run(debug=True, host='127.0.0.1', port=5000)