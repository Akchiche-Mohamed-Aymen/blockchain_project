from fastapi import FastAPI, HTTPException
from auth import login_user, register_user
from project import add_project , assign_project , get_projects , apply_project
from schemas import UserLogin, UserRegister , Project , Assign 
#enable CORS for all origins
from fastapi.middleware.cors import CORSMiddleware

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
@app.get("/get_projects/{client_id}")
def get_all(client_id: str):
    result = get_projects(client_id)
    return result
    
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
# uvicorn server:app --reload