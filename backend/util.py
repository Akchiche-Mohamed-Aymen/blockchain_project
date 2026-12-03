import uuid , json

def create_id():
    return str(uuid.uuid4())
users  = json.loads(open("./data/users.json").read())
def get_user_by_id(user_id):
    for user in users:
        if user["user_id"] == user_id:
            return user
    return None