import datetime
import json

from util import users
disputes = json.load(open('./data/dispute.json'))
projects = json.load(open('./data/projects.json'))
wallet = json.load(open('./data/Wallet.json'))

def get_project_by_id(project_id):
    project = projects.get(project_id , None)
    return project

def create_dispute(project_id , description):
    dispute = {
        "project_id": project_id,
        "description": description,
        "status": "pending"
    }
    disputes.append(dispute)
    with open('./data/dispute.json', 'w') as f:
        json.dump(disputes, f)
    return {"status": "success", "message": "Dispute created successfully."}

def get_opened_disputes():
    open_disputes = [{**dispute , **get_project_by_id(dispute['project_id'])} for dispute in disputes if dispute['status'] == 'pending']
    return open_disputes
def resolve_dispute(project_id , to_freelancer , to_client):
    for i in range(len(disputes)):
        if disputes[i]['project_id'] == project_id:
            disputes[i]['status'] = 'resolved'
            if to_freelancer:
                for j in range(len(users)):
                    if users[j]['user_id'] == projects[project_id]['freelancer_id']:
                        users[j]['amount'] += wallet[project_id]
                        projects[project_id]['status'] = 'completed'
                        projects[project_id]['updated_at'] = str(datetime.datetime.now())
                        wallet[project_id]  = 0
                        break
            if to_client:
                for j in range(len(users)):
                    if users[j]['user_id'] == projects[project_id]['client_id']:
                        users[j]['budget'] =  wallet[project_id]
                        projects[project_id]['status'] = 'in_progress'
                        projects[project_id]['updated_at'] = str(datetime.datetime.now())
                        wallet[project_id]  = 0
                        break
            with open('./data/users.json', 'w') as f:
                json.dump(users, f , indent=4)
            with open('./data/Wallet.json', 'w') as f:
                json.dump(wallet, f , indent=4)
            with open('./data/dispute.json', 'w' ) as f:
                json.dump(disputes, f , indent=4)
            return {"status": "success", "message": "Dispute resolved successfully."}
    return {"status": "error", "message": "Dispute not found."}
'''
client + free = POST  project_id
----------------------------
Admin 
GET /disputes

POST (true , false)
POST (false , true)
'''
