import json
from util import create_id
import datetime
#'opened','in_progress','submitted','completed','disputed'
filename = "./data/projects.json"
projects  = json.loads(open(filename).read())
def get_projects(client_id):
    client_projects = {pid: project for pid, project in projects.items() if project['client_id'] == client_id}
    return client_projects
def add_project(client_id , title , description , conditions , budget , deadline ):
    project_id = create_id()
    project = {
        "client_id" : client_id,
        "freelancer_id" : "" ,
        "title" : title,
        "status" : "opened",
        "description" : description , "conditions" : conditions , "budget" : budget  , "deadline" : deadline,
        "created_at" : str(datetime.datetime.now()),
        "updated_at": ""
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
    projects[project_id]['status'] = 'in_progress'
    projects[project_id]['updated_at'] = str(datetime.datetime.now())
    with open(filename, "w" , encoding="utf-8") as f:
                json.dump(projects, f , indent=4)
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
      