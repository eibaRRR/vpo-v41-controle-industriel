from time import perf_counter
from PIL import Image, ImageDraw
import numpy as np
import torch
import torch.nn.functional as F
from torchvision.models import resnet18, ResNet18_Weights
from .data import root

torch.set_num_threads(4)
torch.manual_seed(42)
names=['A_baseline','B_local','B_mean']
levels=[90,95,97.5,99]

def load(row):
    return Image.open(root/row.relative_path).convert('RGB').resize((224,224),Image.Resampling.BILINEAR)

def defect(im,x=107):
    copy=im.copy()
    ImageDraw.Draw(copy).ellipse((x,100,x+15,115),fill=(22,18,15))
    return copy

def model():
    net=resnet18(weights=ResNet18_Weights.IMAGENET1K_V1)
    return torch.nn.Sequential(*list(net.children())[:6]).eval()

def classic(im):
    rgb=np.asarray(im,dtype=np.float32)/255
    gray=rgb.mean(2)
    hist=[np.histogram(c,16,(0,1))[0]/gray.size for c in rgb.transpose(2,0,1)]
    texture=[v for axis in (0,1) for g in [abs(np.diff(gray,axis=axis))] for v in [g.mean(),g.std()]]
    return torch.tensor(np.r_[*hist,texture],dtype=torch.float32)

@torch.inference_mode()
def patches(net,im):
    x=torch.tensor(np.asarray(im)/255,dtype=torch.float32)
    x=(x-torch.tensor([.485,.456,.406]))/torch.tensor([.229,.224,.225])
    h=net(x.permute(2,0,1).unsqueeze(0))
    return F.normalize(F.avg_pool2d(h,3,1,1)[0].flatten(1).T,dim=1)

def fit(net,rows):
    rng=np.random.default_rng(42)
    a,b=[],[]
    for row in rows.itertuples():
        im=load(row)
        a.append(classic(im))
        p=patches(net,im)
        b.append(p[rng.choice(len(p),12,replace=False)])
    return torch.stack(a),torch.cat(b)

def predict(net,bank,im):
    start=perf_counter()
    a=classic(im)
    t1=perf_counter()
    sa=torch.linalg.vector_norm(bank[0]-a,dim=1).min().item()
    t2=perf_counter()
    p=patches(net,im)
    t3=perf_counter()
    dist=(2-2*(p@bank[1].T).amax(1)).clamp_min(0).sqrt()
    sb=dist.topk(5).values.mean().item()
    sm=dist.mean().item()
    return [sa,sb,sm],np.diff([start,t1,t2,t3,perf_counter()])*1000
