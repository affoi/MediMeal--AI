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
        match_type = "none"
        for med in self.kb['medicines']:
            med_name_lower = med['name'].lower()
            gen_name_lower = med['generic_name'].lower()
            if norm_med == med_name_lower or norm_med == gen_name_lower:
                med_data = med
                match_type = "exact"
                break
            elif norm_med in med_name_lower or norm_med in gen_name_lower:
                med_data = med
                match_type = "partial"
                # Don't break immediately, might find an exact match later
                
        if not med_data:
            return self._generate_unknown_response(medicine_name, food_item)

        # Check for food interaction
        is_unsafe = False
        for unsafe in med_data['unsafe_foods']:
            if norm_food in unsafe.lower() or unsafe.lower() in norm_food:
                is_unsafe = True
                break
        
        # Confidence Score
        confidence_score = 90 if match_type == "exact" else 75

        # Calculate Safety Score & Basic fields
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
            safety_score = 95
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

        # --- NEW INTELLIGENT FIELDS ---
        # 1. Summary
        if is_unsafe:
            summary = f"{food_item.capitalize()} may reduce the effectiveness or cause issues with this {med_data['generic_name'].lower()}."
        else:
            summary = f"{food_item.capitalize()} is generally safe to consume with {med_data['name']}."

        # 3. Interaction Type
        interaction_type = "No Significant Interaction"
        interaction_reason_lower = med_data.get('interaction_reason', '').lower()
        if is_unsafe:
            if "absorb" in interaction_reason_lower or "bind" in interaction_reason_lower:
                interaction_type = "Absorption Inhibition"
            elif "enzyme" in interaction_reason_lower or "metabol" in interaction_reason_lower or "break down" in interaction_reason_lower:
                interaction_type = "Metabolism Interference"
            elif "potassium" in interaction_reason_lower or "vitamin" in interaction_reason_lower:
                interaction_type = "Nutrient Interaction"
            elif "drowsi" in interaction_reason_lower or "cns" in interaction_reason_lower or "alcohol" in interaction_reason_lower:
                interaction_type = "CNS Depression"
            else:
                interaction_type = "General Interaction"

        # 4. Why This Matters
        if is_unsafe:
            why_this_matters = "This interaction may silently reduce treatment effectiveness, leading to delayed recovery or adverse effects."
        else:
            why_this_matters = "No major interaction detected. Maintaining proper diet helps your medication work as intended."

        # 5. Quick Actions
        quick_actions = []
        if is_unsafe:
            quick_actions = [
                f"Maintain 2-4 hour gap between medicine and {food_item}",
                "Prefer taking medicine with water",
                "Consult doctor if unsure"
            ]
        else:
            quick_actions = [
                "Can be taken together safely",
                "Take as prescribed by your doctor"
            ]

        # 6. Dynamic Emergency Message
        dynamic_emergency_message = None
        if risk_level == "Dangerous":
            dynamic_emergency_message = "Seek immediate medical attention if symptoms like bleeding, dizziness, or chest pain occur."
        elif risk_level == "Caution":
            dynamic_emergency_message = "Monitor symptoms and follow timing recommendations carefully."

        # 7. Safety Score Meaning
        safety_score_meaning = {}
        if risk_level == "Safe":
            safety_score_meaning = {"label": "Safe", "description": "No significant interaction"}
        elif risk_level == "Caution":
            safety_score_meaning = {"label": "Moderate Risk", "description": "May affect medicine effectiveness"}
        else:
            safety_score_meaning = {"label": "High Risk", "description": "Potentially dangerous interaction"}

        # 8. Timing Visual
        if is_unsafe:
            timing_visual = f"{food_item.capitalize()} → (wait 2 hrs) → Medicine"
        else:
            timing_visual = f"{food_item.capitalize()} + Medicine → OK"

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
            "health_condition_impact": condition_impact,
            # New fields
            "summary": summary,
            "confidence_score": confidence_score,
            "interaction_type": interaction_type,
            "why_this_matters": why_this_matters,
            "quick_actions": quick_actions,
            "dynamic_emergency_message": dynamic_emergency_message,
            "safety_score_meaning": safety_score_meaning,
            "timing_visual": timing_visual,
            "personalization_note": "Risk may vary based on age, dosage, and medical history.",
            "source_hint": "Based on clinical pharmacology guidelines and standard drug-food interaction data."
        }

    def _generate_unknown_response(self, medicine_name: str, food_item: str) -> Dict[str, Any]:
        norm_med = self.normalize_name(medicine_name)
        
        # Keyword-based inference
        generic_name = "Unknown"
        summary = f"Medicine '{medicine_name}' not explicitly found. Showing general precautions."
        inferred_type = "No Significant Interaction"
        
        if "antibiotic" in norm_med or "cillin" in norm_med or "mycin" in norm_med:
            generic_name = "Antibiotic (Inferred)"
            summary = "Antibiotics often interact with dairy and calcium-rich foods."
            inferred_type = "Absorption Inhibition"
        elif "statin" in norm_med:
            generic_name = "Statin (Inferred)"
            summary = "Statins often interact with grapefruit."
            inferred_type = "Metabolism Interference"
        elif "blood thinner" in norm_med or "aspirin" in norm_med or "warfarin" in norm_med:
            generic_name = "Blood Thinner (Inferred)"
            summary = "Blood thinners often interact with Vitamin K-rich leafy greens."
            inferred_type = "Nutrient Interaction"

        return {
            "medicine": medicine_name,
            "generic_name": generic_name,
            "food_item": food_item,
            "risk_level": "Caution",
            "safety_score": 50,
            "explanation": f"Medicine '{medicine_name}' not found in our database. Please verify the name or consult a professional.",
            "side_effects": ["Unknown interaction risks"],
            "timing_recommendation": "Consult your pharmacist for specific timing.",
            "safer_alternatives": ["Stick to plain water until verified"],
            "emergency_alert": "Always consult a doctor before mixing unverified substances.",
            "health_condition_impact": "Cannot assess condition-specific risk for unknown medication.",
            # New fields
            "summary": summary,
            "confidence_score": 50,
            "interaction_type": inferred_type,
            "why_this_matters": "Unknown medications carry unpredictable risks when mixed with certain foods.",
            "quick_actions": ["Consult doctor or pharmacist", "Avoid taking with complex meals", "Take with water"],
            "dynamic_emergency_message": "Monitor symptoms carefully and seek help if adverse reactions occur.",
            "safety_score_meaning": {"label": "Moderate Risk", "description": "Information missing or inferred"},
            "timing_visual": "Food → (wait 2 hrs) → Medicine (Precaution)",
            "personalization_note": "Risk may vary based on age, dosage, and medical history.",
            "source_hint": "Based on clinical pharmacology guidelines and standard drug-food interaction data."
        }
