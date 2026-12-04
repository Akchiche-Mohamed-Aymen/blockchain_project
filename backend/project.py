import json
from util import create_id , get_user_by_id , users
import datetime
#'opened','in_progress','submitted','completed','disputed'
filename = "./data/projects.json"
projects  = json.loads(open(filename).read())
wallet  = json.loads(open("./data/Wallet.json").read())

def get_projects():
  return projects
def add_project(client_id , title , description , conditions , budget , deadline ):
    project_id = create_id()
    project = {
        "client_id" : client_id,
        "freelancer_id" : "" ,
        "title" : title,
        "status" : "opened",
        "description" : description , "conditions" : conditions , "budget" : budget  , "deadline" : deadline,
        "created_at" : str(datetime.datetime.now()),
        "updated_at": "",
        "work_link" : "",
        "submitted_at" : ""
    }
    projects[project_id] = project
    with open(filename, "w" , encoding="utf-8") as f:
            json.dump(projects, f , indent=4)
    return {
        "project_id" : project_id ,
        "status": "success",
        "message": "Project added successfully"
    }

def assign_project(project_id , freelancer_id):
    projects[project_id]['freelancer_id'] = freelancer_id
    wallet[project_id] = projects[project_id]['budget']
    projects[project_id]['budget'] = 0
    projects[project_id]['status'] = 'in_progress'
    projects[project_id]['updated_at'] = str(datetime.datetime.now())
    with open(filename, "w" , encoding="utf-8") as f:
                json.dump(projects, f , indent=4)
    with open("./data/Wallet.json", "w" , encoding="utf-8") as f:
                json.dump(wallet, f , indent=4)
    return {
            "status": "success",
            "message": "Project assigned successfully"
    }
def apply_project(project_id , freelancer_id):
    projects[project_id]['freelancer_id'] = freelancer_id
    projects[project_id]['status'] = 'applied'
    projects[project_id]['updated_at'] = str(datetime.datetime.now())
    with open(filename, "w" , encoding="utf-8") as f:
                json.dump(projects, f , indent=4)
    return {
            "status": "success",
            "message": "You applied successfully"
    }
def submit_project(project_id , work_link):
    try:
        projects[project_id]['work_link'] = work_link
        projects[project_id]['status'] = 'submitted'
        projects[project_id]['submitted_at'] = str(datetime.datetime.now())
        with open(filename, "w" , encoding="utf-8") as f:
                    json.dump(projects, f , indent=4)
        return {
                "status": "success",
                "message": "Project submitted successfully"
     }
    except :
        return {
               "status": "error",
                "message": "Project not found"
                }
def accept_project(project_id):
    try:
        projects[project_id]['status'] = 'completed'
        projects[project_id]['updated_at'] = str(datetime.datetime.now())
        freelancer_id = projects[project_id]['freelancer_id']
        freelancer = get_user_by_id(freelancer_id)
        if freelancer:
            freelancer['amount'] += wallet[project_id]
            wallet[project_id] = 0
            for i in range(len(users)):
                if users[i]['user_id'] == freelancer_id:
                    users[i] = freelancer
                    break
        with open(filename, "w" , encoding="utf-8") as f:
                    json.dump(projects, f , indent=4)
        with open("./data/Wallet.json", "w" , encoding="utf-8") as f:
                    json.dump(wallet, f , indent=4)
        with open("./data/users.json", "w" , encoding="utf-8") as f:
                    json.dump(users, f , indent=4)
        return {
                "status": "success",
                "message": "Project accepted successfully"
     }
    except :
        return {
               "status": "error",
                "message": "Project not found"
                }
def get_Wallet(freelancer_id):
    freelancer = get_user_by_id(freelancer_id)
    if freelancer:
        return {"amount" : freelancer['amount'] , "status" : "success" , "message" : "Wallet fetched successfully"}
    else:
        return {"status" : "error" , "message" : "Freelancer not found"}

def get_locked_money(project_id):
    if project_id in wallet:
        return {"amount" : wallet[project_id] , "status" : "success" , "message" : "Locked money fetched successfully"}
    else:
        return {"status" : "error" , "message" : "Project not found"}