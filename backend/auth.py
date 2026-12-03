import json
from util import create_id
users = json.loads(open("./data/users.json").read())
def login_user(username, password):
    for user in users:
        if user["username"] == username and user["password"] == password:
            return {
                "status": "success",
                "message": "Login successful",
                "user_id": user["user_id"],
                "role": user["role"]
            }

    return {
        "status": "error",
        "message": "Invalid username or password"
    }
def register_user(username, password, email ,role,address = "" ):
    # Check if user already exists
    for user in users:
        if user["username"] == username:
            return {
                "status": "error",
                "message": "Username already exists"
            }
        if role not in ["freelancer", "client"]:
            return {
                "status": "error",
                "message": "Invalid role."
            }
    user_id = create_id()
    new_user = {
        "user_id": user_id,
        "username": username,
        "password": password,
        "email": email,
        "role": role,
        "address": address,
        
    }
    if role == "freelancer":
        new_user['amount'] = 0
    users.append(new_user)
    with open("./data/users.json", "w" , encoding="utf-8") as f:
        json.dump(users, f , indent=4)

    return {
        "user_id" : user_id,
        "status": "success",
        "message": "User registered successfully"
    }
       
#uvicorn server:app --reload
