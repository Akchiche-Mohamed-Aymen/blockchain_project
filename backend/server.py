from fastapi import FastAPI, HTTPException
from auth import login_user, register_user
from project import add_project , assign_project , get_projects , apply_project ,accept_project , submit_project , get_Wallet
from schemas import UserLogin, UserRegister , Project , Assign  , Submit , Accept , Dispute , ResolveDispute
from dispute import create_dispute , get_opened_disputes , resolve_dispute
#enable CORS for all origins
from fastapi.middleware.cors import CORSMiddleware
from util import get_user_by_id
app = FastAPI(title="Freelance Platform API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/register")
def register(user: UserRegister):
    result = register_user(
        username=user.username,
        password=user.password,
        email=user.email,
        role=user.role,
    )

    if result["status"] == "error":
        raise HTTPException(status_code=400, detail=result["message"])

    return result


@app.post("/login")
def login(user: UserLogin):
    result = login_user(
        username=user.username,
        password=user.password
    )

    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
@app.get("/get_projects")
def get_all():
    result = get_projects()
    return result
@app.get("/wallet/{freelancer_id}")
def get_wallet(freelancer_id: str):
    result = get_Wallet(freelancer_id)
    if result["status"] == "error":
                raise HTTPException(status_code=400, detail=result["message"])
        
    return result
@app.get("/user/{user_id}")
def get_username(user_id: str):
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {"status": "success", "user_id": user_id, "username": user["username"]}
@app.post("/add_project")
def add_new_project(project: Project):
    result = add_project(**project.model_dump())
    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
@app.post("/demand_project")
def demand(data:Assign):
    result = apply_project(**data.model_dump())
    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
@app.post("/assign_project")
def assign_project_to_freelancer(data:Assign):
    result = assign_project(**data.model_dump())
    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
@app.post("/submit_project")
def submit_project_to_client(data:Submit):
    result = submit_project(**data.model_dump())
    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
@app.post("/accept_project")
def accept_project_by_client(data:Accept):
    result = accept_project(**data.model_dump())
    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
@app.get("/disputes")
def get_all():
    return get_opened_disputes()
@app.post("/create_dispute")
def create_new_dispute(data:Dispute):
    result = create_dispute(**data.model_dump())
    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
@app.post("/resolve_dispute")
def resolve_dispute_by_admin(data:ResolveDispute):
    result = resolve_dispute(**data.model_dump())
    if result["status"] == "error":
            raise HTTPException(status_code=400, detail=result["message"])
    
    return result
# uvicorn server:app --reload