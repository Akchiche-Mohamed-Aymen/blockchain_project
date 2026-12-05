import json

from util import users
disputes = json.load(open('./data/dispute.json'))
projects = json.load(open('./data/projects.json'))
wallet = json.load(open('./data/Wallet.json'))
def accept_project(project_id):
    try:
        for i in range(len(users)):
            if users[i]['user_id'] == projects[project_id]['freelancer_id']:
                users[i]['amount'] += wallet[project_id]
                wallet[project_id] = 0
                projects[project_id]['status'] = 'completed'
                projects[project_id]['updated_at'] = str(datetime.datetime.now())
                break

        with open(filename, "w", encoding="utf-8") as f:
            json.dump(projects, f, indent=4)
        with open("./data/Wallet.json", "w", encoding="utf-8") as f:
            json.dump(wallet, f, indent=4)
        with open("./data/users.json", "w", encoding="utf-8") as f:
            json.dump(users, f, indent=4)
        return {"status": "success", "message": "Project accepted successfully"}
    except KeyError:
        return {"status": "error", "message": "Project not found"}




def resolve_dispute(project_id , to_freelancer , to_client):
    for i in range(len(disputes)):
        if disputes[i]['project_id'] == project_id:
            disputes[i]['status'] = 'resolved'
            if to_freelancer:
                for j in range(len(users)):
                    if users[j]['user_id'] == projects[project_id]['freelancer_id']:
                        users[j]['amount'] += projects[project_id]['budget']
                        wallet['amount'] -= wallet['amount']
                        break
            if to_client:
                for j in range(len(users)):
                    if users[j]['user_id'] == projects[project_id]['client_id']:
                        users[j]['amount'] += projects[project_id]['budget']
                        wallet['amount'] -= wallet['amount']
                        break
            with open('./data/users.json', 'w') as f:
                json.dump(users, f , indent=4)
            with open('./data/Wallet.json', 'w') as f:
                json.dump(wallet, f , indent=4)
            with open('./data/dispute.json', 'w' ) as f:
                json.dump(disputes, f , indent=4)
            return {"status": "success", "message": "Dispute resolved successfully."}
    return {"status": "error", "message": "Dispute not found."}
