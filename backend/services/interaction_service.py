import json
import os
from typing import Dict, Any, Optional

class InteractionService:
    def __init__(self, kb_path: str):
        with open(kb_path, 'r') as f:
            self.kb = json.load(f)
    
    def normalize_name(self, name: str) -> str:
        # Basic normalization: lowercase and strip
        return name.lower().strip()

    def check_interaction(self, medicine_name: str, food_item: str, health_condition: str = "General") -> Dict[str, Any]:
        norm_med = self.normalize_name(medicine_name)
        norm_food = self.normalize_name(food_item)
        
        # Find medicine in KB
        med_data = None
        for med in self.kb['medicines']:
            if norm_med in med['name'].lower() or norm_med in med['generic_name'].lower():
                med_data = med
                break
        
        if not med_data:
            return self._generate_unknown_response(medicine_name, food_item)

        # Check for food interaction
        is_unsafe = False
        for unsafe in med_data['unsafe_foods']:
            if norm_food in unsafe.lower() or unsafe.lower() in norm_food:
                is_unsafe = True
                break
        
        # Calculate Safety Score
        safety_score = 100
        risk_level = "Safe"
        
        if is_unsafe:
            if med_data['severity'] == "Dangerous":
                safety_score = 20
                risk_level = "Dangerous"
            else:
                safety_score = 50
                risk_level = "Caution"
        else:
            safety_score = 95 # Nothing is 100% in medicine
            risk_level = "Safe"

        # Apply Health Condition Multiplier
        condition_impact = ""
        if health_condition in self.kb['health_conditions']:
            cond_data = self.kb['health_conditions'][health_condition]
            multiplier = cond_data.get('severity_multiplier', 1.0)
            if multiplier > 1.0 and is_unsafe:
                safety_score = max(0, int(safety_score / multiplier))
                condition_impact = f"Increased risk due to {health_condition}: {cond_data['additional_warnings']}"
            elif not is_unsafe:
                condition_impact = f"Note for {health_condition}: {cond_data['additional_warnings']}"

        # Emergency Alert
        emergency_alert = None
        if risk_level == "Dangerous":
            emergency_alert = "HIGH PRIORITY: Consult doctor immediately. " + med_data.get('emergency_warning', "")

        return {
            "medicine": med_data['name'],
            "generic_name": med_data['generic_name'],
            "food_item": food_item,
            "risk_level": risk_level,
            "safety_score": safety_score,
            "explanation": med_data['interaction_reason'] if is_unsafe else f"No known major interaction between {med_data['name']} and {food_item}.",
            "side_effects": med_data['side_effects'] if is_unsafe else [],
            "timing_recommendation": med_data['timing_recommendation'],
            "safer_alternatives": med_data['safer_alternatives'] if is_unsafe else [],
            "emergency_alert": emergency_alert,
            "health_condition_impact": condition_impact
        }

    def _generate_unknown_response(self, medicine_name: str, food_item: str) -> Dict[str, Any]:
        return {
            "medicine": medicine_name,
            "generic_name": "Unknown",
            "food_item": food_item,
            "risk_level": "Caution",
            "safety_score": 50,
            "explanation": f"Medicine '{medicine_name}' not found in our database. Please verify the name or consult a professional.",
            "side_effects": ["Unknown interaction risks"],
            "timing_recommendation": "Consult your pharmacist for specific timing.",
            "safer_alternatives": ["Stick to plain water until verified"],
            "emergency_alert": "Always consult a doctor before mixing unverified substances.",
            "health_condition_impact": "Cannot assess condition-specific risk for unknown medication."
        }
