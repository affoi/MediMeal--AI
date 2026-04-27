import sys
import os

# Add the current directory to path so we can import backend
sys.path.append(os.getcwd())

from backend.services.interaction_service import InteractionService
import json

def test_backend_logic():
    kb_path = "backend/data/knowledge_base.json"
    service = InteractionService(kb_path)
    
    print("--- Test 1: Dangerous Interaction (Warfarin + Spinach) ---")
    res1 = service.check_interaction("Warfarin", "Spinach")
    print(json.dumps(res1, indent=2))
    assert res1["risk_level"] == "Dangerous"
    
    print("\n--- Test 2: Safe Interaction (Amoxicillin + Rice) ---")
    res2 = service.check_interaction("Amoxicillin", "Rice")
    print(json.dumps(res2, indent=2))
    assert res2["risk_level"] == "Safe"
    
    print("\n--- Test 3: Health Condition Impact (Metformin + Alcohol + Pregnancy) ---")
    res3 = service.check_interaction("Metformin", "Alcohol", "Pregnancy")
    print(json.dumps(res3, indent=2))
    # Original score for Dangerous is 20, with Pregnancy (multiplier 2.0) it should be 10
    assert res3["safety_score"] <= 10
    
    print("\n--- Test 4: Unknown Medicine ---")
    res4 = service.check_interaction("UnknownMed", "Pizza")
    print(json.dumps(res4, indent=2))
    assert res4["generic_name"] == "Unknown"

    print("\nAll logic tests passed!")

if __name__ == "__main__":
    test_backend_logic()
