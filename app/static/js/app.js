(async () => {
"use strict";
const $=id=>document.getElementById(id), SESSION="clearpath.session";
const savedSession=JSON.parse(localStorage.getItem(SESSION)||"null");
let activeUsername=savedSession?.username||"";
let sessionToken=savedSession?.token||"";
async function api(url, options={}) {
    const headers={ "Content-Type":"application/json", ...(options.headers||{}) };
    if(sessionToken) headers["X-Clearpath-Session"]=sessionToken;
    const response=await fetch(url,{...options,headers});
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(result.error||`Request failed (${response.status})`);
    return result;
}
const bootstrap=await api("/api/bootstrap");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(Number(n)||0);
const stamp=()=>new Date().toISOString().slice(0,16);
const initials=s=>(s||"U").split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
<<<<<<< HEAD
const stages=["Prospect","Viewing","Offer","Under Contract","Escalated","Closed Won","Closed Lost"];
=======
const stages=["Prospect","Viewing","Offer","Under Contract","Closed Won","Closed Lost"];
>>>>>>> origin/G5SPWSU-Phase3
const session=savedSession;
if(!session){location.href="login.html";return;}
activeUsername=session.username;
let users=bootstrap.users||[];
let me=users.find(u=>u.username===session.username);
if(!me){localStorage.removeItem(SESSION);location.href="login.html";return;}
let imageLibrary=bootstrap.images||[];
let knownUnread=new Set();
// Never manufacture demo records in the browser. The SQLite database is the
// sole source of truth; an empty database must render as an empty workspace.
let data=bootstrap.state||{
    contacts:[], properties:[], deals:[], tasks:[], events:[],
    activity:[], messages:[], documents:[]
};
<<<<<<< HEAD
const { MessageOriginator, MessageHistoryCaretaker, MessageSubject, MessageAlertObserver, canTransitionDeal } = window.ClearpathPatterns;
const messageOriginator = new MessageOriginator(data.messages.filter(message => message.sender === me.username));
const messageHistory = new MessageHistoryCaretaker(messageOriginator, 20);
const messageSubject = new MessageSubject();
=======
>>>>>>> origin/G5SPWSU-Phase3
let saveQueue=Promise.resolve();
const persist=()=>{
    const snapshot=JSON.stringify(data);
    saveQueue=saveQueue.catch(()=>{}).then(()=>api("/api/state",{method:"PUT",body:snapshot}));
    saveQueue.catch(error=>toast(`Database save failed: ${error.message}`));
    return saveQueue;
};
const imageById=id=>imageLibrary.find(x=>String(x.id)===String(id));
function refreshImageSelectors(){
    const profileSelect=$("profile-image-select");
    if(profileSelect){
        const selected=me.profile_image_id||profileSelect.value||"";
        profileSelect.innerHTML='<option value="">No profile photo</option>'+imageLibrary.map(i=>`<option value="${i.id}">${esc(i.name)} · ${esc(i.uploadedBy)}</option>`).join("");
        profileSelect.value=selected;
        updateProfilePreview();
    }
    const propSelect=document.querySelector('#form-fields select[name="image_id"]');
    if(propSelect){
        const selected=propSelect.value;
        propSelect.innerHTML='<option value="">No property photo</option>'+imageLibrary.map(i=>`<option value="${i.id}">${esc(i.name)} · ${esc(i.uploadedBy)}</option>`).join("");
        propSelect.value=selected;
        updatePropertyPreview();
    }
}
function updateProfilePreview(){
    const img=$("profile-image-preview"),id=$("profile-image-select")?.value,image=imageById(id);
    if(img){img.src=image?.dataUrl||"";img.classList.toggle("has-image",!!image);img.alt=image?"Selected profile photo":"No profile photo selected";}
}
function updatePropertyPreview(){
    const img=document.querySelector("#form-fields .property-image-preview"),id=document.querySelector('#form-fields select[name="image_id"]')?.value,image=imageById(id);
    if(img){img.src=image?.dataUrl||"";img.classList.toggle("has-image",!!image);}
}
function renderImageLibrary(){
    const host=$("image-library-list");if(!host)return;
    // Keep the Documents library private to the signed-in uploader, while
    // imageById() and selectors continue using the shared image collection.
    const myUploads=imageLibrary.filter(i=>String(i.uploadedByUsername||"").toLowerCase()===String(me.username||"").toLowerCase());
    host.innerHTML=myUploads.map(i=>`<article class="library-image-card"><img src="${i.dataUrl}" alt="${esc(i.name)}"><div><strong>${esc(i.name)}</strong><small>Uploaded by ${esc(i.uploadedBy||"You")}</small><button class="row-action" data-image-delete="${i.id}">Remove</button></div></article>`).join("")||'<div class="empty-state">You have not uploaded any images yet.</div>';
}
function storeImageFile(file){
    return new Promise((resolve,reject)=>{
        if(!file||!file.type.startsWith("image/"))return reject(Error("Choose an image file."));
        if(file.size>12*1024*1024)return reject(Error("Image must be 12 MB or smaller."));
        const reader=new FileReader();
        reader.onerror=()=>reject(Error("Could not read image."));
        reader.onload=()=>{
            const source=new Image();
            source.onerror=()=>reject(Error("This image file could not be opened."));
            source.onload=()=>{
                    const scale=Math.min(1,1600/Math.max(source.width,source.height));
                    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale));
                    canvas.getContext("2d").drawImage(source,0,0,canvas.width,canvas.height);
                    let dataUrl=canvas.toDataURL("image/jpeg",.78);
                    if(dataUrl.length>1100000)dataUrl=canvas.toDataURL("image/jpeg",.62);
                    if(dataUrl.length>1400000)return reject(Error("Image is too large after compression. Try a smaller image."));
                    api("/api/images",{method:"POST",body:JSON.stringify({name:file.name,dataUrl})})
                        .then(result=>{const entry=result.image;imageLibrary.unshift(entry);resolve(entry);})
                        .catch(error=>reject(Error(`Could not save image to SQLite: ${error.message}`)));
            };
            source.src=reader.result;
        };
        reader.readAsDataURL(file);
    });
}
function messageIsUnread(message){
    const recipientMatches=String(message.recipient||"").trim().toLowerCase()===String(me.username||"").trim().toLowerCase();
    const readValue=message.read;
    const isRead=readValue===true||readValue===1||String(readValue).trim().toLowerCase()==="true"||String(readValue).trim()==="1";
    return recipientMatches&&!isRead;
}
function refreshMessageAlerts(notify=false){
    const unread=data.messages.filter(messageIsUnread);
    const ids=new Set(unread.map(message=>String(message.id)));
    const newIds=[...ids].filter(id=>!knownUnread.has(id));
    const count=$("message-alert-count");
    if(count){
        count.textContent=String(unread.length);
        count.classList.toggle("hidden",unread.length===0);
        count.setAttribute("aria-label",`${unread.length} unread messages`);
    }
    const alertButton=$("message-alert-button");
    if(alertButton){
        alertButton.classList.toggle("hidden",me.role==="admin");
        alertButton.setAttribute("aria-label",unread.length?`${unread.length} unread messages`:"No unread messages");
        alertButton.title=unread.length?`${unread.length} unread messages`:"Messenger";
    }
    const nav=document.querySelector('[data-view="messages"]');
    if(nav){
        let badge=nav.querySelector(".nav-unread-count");
        if(unread.length){
            if(!badge){badge=document.createElement("span");badge.className="nav-unread-count";badge.setAttribute("aria-label","Unread messages");nav.appendChild(badge);}
            badge.textContent=unread.length>99?"99+":String(unread.length);
        }else badge?.remove();
    }
<<<<<<< HEAD
    if(notify&&newIds.length)messageSubject.notify({type:"received",count:newIds.length});
=======
    if(notify&&newIds.length)toast(newIds.length===1?"You have a new message.":`You have ${newIds.length} new messages.`);
>>>>>>> origin/G5SPWSU-Phase3
    knownUnread=ids;
}
let currentView="dashboard", editing=null, formType=null, lastDealId=null, undoStack=[],redoStack=[];
const log=msg=>{if(me.role==="client")return;const nextId=Math.max(0,...data.activity.map(entry=>Number(entry.id)||0))+1;data.activity.unshift({id:nextId,message:msg,created_at:stamp(),owner_username:me.username});data.activity=data.activity.slice(0,50);persist();};
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2500);}
<<<<<<< HEAD
messageSubject.subscribe(new MessageAlertObserver(event => {
    if(event.type==="received") toast(event.count===1?"You have a new message.":`You have ${event.count} new messages.`);
    if(event.type==="sent") toast("Message sent. You can undo the send from the message list.");
}));
=======
>>>>>>> origin/G5SPWSU-Phase3
function currentUsers(){return users;}
async function refreshMe(){const latest=await api("/api/bootstrap");users=latest.users||[];me=users.find(u=>u.username===session.username);if(!me){localStorage.removeItem(SESSION);location.href="login.html";}}
function renderProfileAvatar(){
    const image=imageById(me.profile_image_id);
    for(const id of ["sidebar-avatar","top-avatar"]){const el=$(id);if(!el)continue;el.innerHTML=image?`<img src="${image.dataUrl}" alt="${esc(me.full_name)}">`:initials(me.full_name);el.classList.toggle("avatar-photo",!!image);}
}
function init(){
    $("sidebar-name").textContent=me.full_name;$("sidebar-role").textContent=me.role.toUpperCase();$("sidebar-avatar").textContent=initials(me.full_name);$("top-avatar").textContent=initials(me.full_name);
    $("today-label").textContent=new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"}).toUpperCase();
    if(me.role==="admin"){
        document.querySelectorAll(".nav-item").forEach(item=>{
<<<<<<< HEAD
            if(!["dashboard","messages"].includes(item.dataset.view)) item.classList.add("hidden");
=======
            if(item.dataset.view!=="dashboard") item.classList.add("hidden");
>>>>>>> origin/G5SPWSU-Phase3
        });
        const overviewNav=document.querySelector('[data-view="dashboard"]');
        if(overviewNav) overviewNav.innerHTML="<span>▦</span>Admin overview";
        $("message-alert-button").classList.add("hidden");
    }
    if(me.role==="client"){
        document.querySelectorAll(".nav-item").forEach(item=>{
            if(!["properties","agents","messages","profile"].includes(item.dataset.view)) item.classList.add("hidden");
        });
    } else if(me.role==="agent") {
        document.querySelectorAll(".nav-item").forEach(item=>{
            if(["agents","admin"].includes(item.dataset.view)) item.classList.add("hidden");
        });
    }
    $("profile-username").textContent=me.username;$("profile-role").textContent=me.role;
    const companyField=$("profile-form").elements.company?.closest(".field");
    if(companyField)companyField.classList.toggle("hidden",me.role==="client");
    if(me.role==="client")me.company="";
    $("profile-form").elements.full_name.value=me.full_name||"";$("profile-form").elements.email.value=me.email||"";$("profile-form").elements.phone.value=me.phone||"";$("profile-form").elements.company.value=me.company||"";$("profile-form").elements.bio.value=me.bio||"";
    $("profile-image-select").value=me.profile_image_id||"";
    refreshImageSelectors();renderImageLibrary();
    render();show(me.role==="admin"?"admin":"dashboard");refreshMessageAlerts(false);
    if(data.messages.some(messageIsUnread))setTimeout(()=>toast("You have unread messages. Open Messenger to view them."),500);
    renderProfileAvatar();
    setInterval(async()=>{try{await saveQueue;const latest=await api("/api/bootstrap");data=latest.state||data;users=latest.users||users;imageLibrary=latest.images||imageLibrary;refreshMessageAlerts(true);refreshImageSelectors();if(currentView==="messages")loadMessages();if(currentView==="documents")loadDocuments();render();}catch(error){console.error("Database refresh failed:",error);}},3000);

}
function render(){
    renderAgents();
    const active=data.deals.filter(d=>!["Closed Won","Closed Lost"].includes(d.stage));
    $("m-deals").textContent=active.length;$("m-value").textContent=money(active.reduce((s,d)=>s+(+d.value||0),0));$("m-contacts").textContent=data.contacts.length;$("m-tasks").textContent=data.tasks.filter(t=>t.status!=="Done").length;
    $("pipeline-preview").innerHTML=["Prospect","Viewing","Offer","Under Contract"].map(st=>`<div class="pipeline-column"><h3>${st}<span>${data.deals.filter(d=>d.stage===st).length}</span></h3>${data.deals.filter(d=>d.stage===st).slice(0,2).map(d=>`<div class="deal-chip"><strong>${esc(d.title)}</strong><small>${esc(d.client)} · ${money(d.value)}</small></div>`).join("")||'<small class="muted">No deals</small>'}</div>`).join("");
    $("task-preview").innerHTML=data.tasks.filter(t=>t.status!=="Done").slice(0,5).map(t=>`<div class="compact-item"><span class="task-check"></span><div><strong>${esc(t.title)}</strong><small>${esc(t.due_date)} · ${esc(t.priority)}</small></div></div>`).join("")||'<div class="empty-state">No open tasks.</div>';
    $("activity-list").innerHTML=data.activity.slice(0,6).map(a=>`<div class="activity-item"><span class="activity-dot"></span><div>${esc(a.message)}<small>${esc(a.created_at)}</small></div></div>`).join("")||'<div class="empty-state">No recent activity.</div>';
    renderDeals();renderContacts();renderProperties();renderTasks();renderEvents();
    if(me.role==="admin") renderAdminOverview();
}
function renderDeals(){
    $("deal-board").innerHTML=stages.map(st=>`<div class="deal-lane"><div class="lane-heading">${st}<span>${data.deals.filter(d=>d.stage===st).length}</span></div>${data.deals.filter(d=>d.stage===st).map(d=>`<article class="deal-card"><h3>${esc(d.title)}</h3><p>${esc(d.client)}<br>${esc(d.property_address)}</p><strong>${money(d.value)}</strong><select data-stage="${d.id}">${stages.map(s=>`<option ${s===d.stage?"selected":""}>${s}</option>`).join("")}</select><div class="history-actions"><button data-edit="deal" data-id="${d.id}">Edit</button><button data-del="deals" data-id="${d.id}">Delete</button></div></article>`).join("")||'<div class="empty-state">No deals</div>'}</div>`).join("");
}
function renderContacts(){
    const q=($("contact-search").value||"").toLowerCase(),rows=data.contacts.filter(c=>(c.name+c.email+c.phone+c.role).toLowerCase().includes(q));
    $("contact-total").textContent=`${rows.length} contacts`;
    $("contacts-table").innerHTML=rows.map(c=>`<tr><td><div class="person-cell"><div class="avatar">${initials(c.name)}</div><strong>${esc(c.name)}</strong></div></td><td><span class="tag">${esc(c.role)}</span></td><td>${esc(c.email)}</td><td>${esc(c.phone)}</td><td>${esc(c.source)}</td><td><button class="row-action" data-edit="contact" data-id="${c.id}">Edit</button> <button class="row-action" data-del="contacts" data-id="${c.id}">Delete</button></td></tr>`).join("")||'<tr><td colspan="6" class="empty-state">No contacts found.</td></tr>';
}
function profileAvatar(account){
    const image=imageById(account?.profile_image_id);
    return image
        ? `<div class="avatar avatar-photo"><img src="${image.dataUrl}" alt="${esc(account?.full_name||"User")} profile photo"></div>`
        : `<div class="avatar">${initials(account?.full_name)}</div>`;
}
function renderAgents(){
    const host=$("agents-list");
    if(!host)return;
    const query=($("agents-search")?.value||"").toLowerCase();
    const agents=users.filter(account=>account.role==="agent"&&`${account.full_name} ${account.company||""} ${account.email||""}`.toLowerCase().includes(query));
    host.innerHTML=agents.map(agent=>`<article class="panel"><div class="user-mini">${profileAvatar(agent)}<div><strong>${esc(agent.full_name)}</strong><small>Real Estate Agent${agent.company?" · "+esc(agent.company):""}</small>${agent.email?`<small>${esc(agent.email)}</small>`:""}${agent.phone?`<small>${esc(agent.phone)}</small>`:""}</div></div>${agent.bio?`<p>${esc(agent.bio)}</p>`:""}</article>`).join("")||'<div class="empty-state">No agent profiles are available yet.</div>';
}
function renderProperties(){
    const host=$("property-grid");
    // The 3-second database refresh re-renders cards. Preserve expanded seller panels
    // so viewing seller details never collapses simply because a refresh occurred.
    const expanded=new Set([...host.querySelectorAll("details.seller-details[open]")].map(el=>el.dataset.propertyId));
    const q=($("property-search").value||"").toLowerCase(),status=$("property-filter").value||"";
    const rows=data.properties.filter(p=>(p.address+p.city+p.property_type).toLowerCase().includes(q)&&(!status||p.status===status));
    host.innerHTML=rows.map(p=>{const seller=users.find(u=>u.username===p.owner_username);return `<article class="property-card"><div class="property-visual">${imageById(p.image_id)?`<img src="${imageById(p.image_id).dataUrl}" alt="${esc(p.address)}">`:"⌂"}</div><div class="property-info"><span class="tag ${p.status==="Available"?"green-tag":"amber-tag"}">${esc(p.status)}</span><h3 style="margin-top:10px">${esc(p.address)}</h3><p>${esc(p.city)}</p><div class="property-price">${money(p.price)}</div><div class="property-meta"><span>${p.beds} beds · ${p.baths} baths</span><span>${esc(p.property_type)}</span></div><details class="seller-details" data-property-id="${esc(String(p.id))}" ${expanded.has(String(p.id))?"open":""}><summary>View seller information</summary><div class="user-mini">${seller?profileAvatar(seller):`<div class="avatar">U</div>`}<div><strong>${esc(seller?.full_name||"Listing owner")}</strong><small>${esc(seller?.role||"Property owner")}</small>${seller?.email?`<a href="mailto:${esc(seller.email)}">${esc(seller.email)}</a>`:""}${seller?.phone?`<a href="tel:${esc(seller.phone)}">${esc(seller.phone)}</a>`:""}</div></div></details><div style="margin-top:13px">${me.role==="admin"||p.owner_username===me.username?`<button class="text-button" data-edit="property" data-id="${p.id}">Edit profile</button> <button class="text-button" data-del="properties" data-id="${p.id}">Delete</button>`:""}</div></div></article>`;}).join("")||'<div class="empty-state">No matching properties.</div>';
}
function renderTasks(){
    $("tasks-table").innerHTML=data.tasks.map(t=>`<tr><td><strong>${esc(t.title)}</strong></td><td>${esc(t.related_to)}</td><td>${esc(t.due_date)}</td><td><span class="tag">${esc(t.priority)}</span></td><td><select data-task-status="${t.id}">${["Open","In Progress","Done"].map(s=>`<option ${s===t.status?"selected":""}>${s}</option>`).join("")}</select></td><td><button class="row-action" data-edit="task" data-id="${t.id}">Edit</button> <button class="row-action" data-del="tasks" data-id="${t.id}">Delete</button></td></tr>`).join("")||'<tr><td colspan="6" class="empty-state">No tasks yet.</td></tr>';
}
function renderEvents(){
    $("events-list").innerHTML=data.events.slice().sort((a,b)=>(a.event_date||"").localeCompare(b.event_date||"")).map(e=>{const d=new Date(e.event_date);return `<div class="event-item"><div class="event-date"><strong>${isNaN(d)? "—":d.getDate()}</strong><small>${isNaN(d)?"TBD":d.toLocaleString("en-US",{month:"short"})}</small></div><div><h3>${esc(e.title)}</h3><p>${esc(e.event_date)} · ${esc(e.location)} · ${esc(e.attendee||"")}</p><p>${esc(e.description||"")}</p></div><div><button class="text-button" data-edit="event" data-id="${e.id}">Edit</button> <button class="text-button" data-del="events" data-id="${e.id}">Delete</button></div></div>`}).join("")||'<div class="empty-state">No scheduled events.</div>';
}
const specs={
    deal:[["title","Deal name","text",1],["client","Client","text",1],["property_address","Property address","text"],["value","Deal value","number",1],["stage","Stage","select",1,stages]],
    contact:[["name","Full name","text",1],["email","Email","email"],["phone","Phone","text"],["role","Role","select",1,["Lead","Buyer","Seller","Both","Agent","Client"]],["source","Lead source","select",0,["Website","Referral","Open house","Social media","Other"]],["notes","Notes","textarea"]],
    property:[["address","Street address","text",1],["city","City, State","text",1],["price","Price","number",1],["beds","Bedrooms","number"],["baths","Bathrooms","number"],["property_type","Type","select",0,["House","Condo","Townhouse","Multi-family","Land"]],["status","Status","select",0,["Available","Pending","Sold"]],["image_id","Property photo","image"]],
    task:[["title","Task","text",1],["related_to","Related deal","text"],["due_date","Due date","date"],["priority","Priority","select",0,["Low","Medium","High"]],["status","Status","select",0,["Open","In Progress","Done"]]],
    event:[["title","Event title","text",1],["event_date","Date and time","datetime-local",1],["location","Location","text"],["attendee","Attendee","text"],["description","Description","textarea"]]
};
function openForm(t,item=null){formType=t;editing=item?.id??null;$("modal-title").textContent=(item?"Edit ":"Add ")+t;
    const existingClientPicker=t==="contact"&&me.role==="agent"&&!item?`<div class="field full"><label for="existing-client-select">Fill from an existing client account</label><select id="existing-client-select" name="client_account"><option value="">Select a registered client (optional)</option>${users.filter(u=>u.role==="client").map(u=>`<option value="${esc(u.username)}">${esc(u.full_name)} · ${esc(u.username)}</option>`).join("")}</select><small class="muted">Selecting an account fills the contact's name, email, and phone.</small></div>`:"";
    const dealClientOptions=t==="deal"?Array.from(new Set([
        ...users.filter(u=>u.role==="client").map(u=>u.full_name).filter(Boolean),
        ...data.contacts.filter(c=>["client","buyer","seller","both"].includes(String(c.role||"").toLowerCase())).map(c=>c.name).filter(Boolean)
    ])).sort((a,b)=>a.localeCompare(b)):[];
    const dealPropertyOptions=t==="deal"?data.properties.filter(p=>p.status!=="Sold").slice().sort((a,b)=>String(a.address).localeCompare(String(b.address))):[];
    $("form-fields").innerHTML=existingClientPicker+specs[t].map(([k,label,kind,req,opts])=>{const v=item?.[k]??({stage:"Prospect",priority:"Medium",status:t==="property"?"Available":"Open",property_type:me.role==="client"?"House":""}[k]||"");let control=kind==="image"?`<div class="image-field"><img class="image-preview property-image-preview" alt="Property preview"><select name="${k}" id="property-image-select"><option value="">No property photo</option>${imageLibrary.map(i=>`<option value="${i.id}" ${String(i.id)===String(v)?"selected":""}>${esc(i.name)} · ${esc(i.uploadedBy)}</option>`).join("")}</select><input type="file" id="property-image-upload" accept="image/*"><small>Select an existing library image or upload a new property image.</small></div>`:kind==="select"?`<select name="${k}">${(me.role==="client"&&k==="property_type"?["House"]:opts).map(o=>`<option ${o===v?"selected":""}>${o}</option>`).join("")}</select>`:kind==="textarea"?`<textarea name="${k}">${esc(v)}</textarea>`:t==="deal"&&k==="client"?`<input name="${k}" type="text" list="deal-client-options" value="${esc(v)}" placeholder="Search registered clients or contacts" ${req?"required":""}><datalist id="deal-client-options">${dealClientOptions.map(name=>`<option value="${esc(name)}"></option>`).join("")}</datalist>`:t==="deal"&&k==="property_address"?`<input name="${k}" type="text" list="deal-property-options" value="${esc(v)}" placeholder="Search available properties"><datalist id="deal-property-options">${dealPropertyOptions.map(p=>`<option value="${esc(p.address)}">${esc([p.city,p.status].filter(Boolean).join(" · "))}</option>`).join("")}</datalist>`:`<input name="${k}" type="${kind}" value="${esc(v)}" ${req?"required":""} ${kind==="number"?'min="0" step="any"':""}>`;return `<div class="field ${kind==="textarea"?"full":""}"><label>${label}${req?" *":""}</label>${control}</div>`}).join("");
    $("modal").classList.remove("hidden");
    refreshImageSelectors();updatePropertyPreview();
}
function closeForm(){$("modal").classList.add("hidden");$("record-form").reset();editing=null;formType=null;}
async function saveRecord(e){e.preventDefault();const p=Object.fromEntries(new FormData(e.currentTarget).entries());if(formType==="contact"){p.client_username=p.client_account||"";delete p.client_account;}if(me.role==="client"&&formType==="property"&&editing===null){
        p.property_type="House";p.status="Available";["price","beds","baths"].forEach(k=>{if(k in p)p[k]=Number(p[k]||0)});
        try{const result=await api("/api/properties",{method:"POST",body:JSON.stringify(p)});data.properties.unshift(result.property);closeForm();render();toast("House posted successfully. It is now visible in the public marketplace.");}
        catch(error){toast(`House was not saved: ${error.message}`);}
        return;
    }
    ["value","price","beds","baths"].forEach(k=>{if(k in p)p[k]=Number(p[k]||0)});
    const table={deal:"deals",contact:"contacts",property:"properties",task:"tasks",event:"events"}[formType];
    if(formType==="property"&&editing!==null){
        const propertyId=Number(editing);
        try{
            const result=await api(`/api/properties/${propertyId}`,{method:"PUT",body:JSON.stringify(p)});
            const index=data.properties.findIndex(item=>Number(item.id)===propertyId);
            if(index<0)throw new Error("The property is no longer in the database. Refresh and try again.");
            data.properties[index]=result.property;
<<<<<<< HEAD
            closeForm();render();toast("Property updated. The existing listing was changed.");
=======
            closeForm();render();toast("Property updated. The existing listing was changed; no copy was created.");
>>>>>>> origin/G5SPWSU-Phase3
        }catch(error){toast(`Property update failed: ${error.message}`);}
        return;
    }
    if(formType==="deal"&&editing){const old=data.deals.find(x=>x.id===editing);undoStack.push({...old});redoStack=[];lastDealId=editing;}
    if(editing){const arr=data[table],i=arr.findIndex(x=>String(x.id)===String(editing));if(i<0)return toast("Record not found. Refresh and try again.");arr[i]={...arr[i],...p,updated_at:stamp()};}
    else data[table].unshift({id:Math.max(0,...data[table].map(x=>x.id||0))+1,...p,...(table==="contacts"?{created_at:stamp()}:{}),...(table==="deals"?{updated_at:stamp()}: {}),...(me.role==="agent"&&["contacts","deals","tasks","events"].includes(table)?{owner_username:me.username}:{})});
    log(`${editing?"Updated":"Created"} ${formType}: ${p.title||p.name||p.address||"record"}`);try{await persist();closeForm();render();toast("Saved successfully.");}catch(error){toast(`Database save failed: ${error.message}`);}
}
function show(v){
<<<<<<< HEAD
    if(me.role==="admin" && !["admin","messages"].includes(v)) v="admin";
    if(me.role==="client"&&!["properties","agents","messages","profile"].includes(v)) v="properties";
=======
    if(me.role==="admin") v="admin";
    if(me.role==="client"&&!["properties","agents","messages"].includes(v)) v="properties";
>>>>>>> origin/G5SPWSU-Phase3
    if(me.role==="agent"&&["agents","admin"].includes(v)) v="dashboard";
    currentView=v;document.querySelectorAll(".view").forEach(x=>x.classList.add("hidden"));$(v+"-view").classList.remove("hidden");document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.view===v));
    const names={dashboard:"Overview",admin:"Admin overview",deals:"Deal pipeline",contacts:"Leads & clients",properties:"Properties",agents:"Find an agent",tasks:"Tasks",calendar:"Calendar",revenue:"Revenue dashboard",messages:"Messenger",documents:"Documents",profile:"Profile & settings"};
    $("page-name").textContent=names[v];$("page-title").textContent=v==="dashboard"?`Welcome back, ${me.full_name}`:names[v];
    $("page-subtitle").textContent=({dashboard:"Your real estate workspace at a glance.",deals:"Follow every client purchase process.",contacts:"Manage leads and existing clients.",properties:"Property profiles and listing details.",tasks:"Organize upcoming to-do items.",calendar:"Schedule showings and client reminders.",revenue:"Closed deals and financial results.",messages:"Communicate with clients and team members.",documents:"Keep critical deal documents together.",profile:"Update your registered user profile.",admin:"Complete database visibility and account administration."})[v];
    if(v==="revenue")loadRevenue();if(v==="messages"){data.messages.forEach(m=>{if(String(m.recipient||"").toLowerCase()===String(me.username||"").toLowerCase())m.read=true;});persist();loadMessages();refreshMessageAlerts(false);}if(v==="documents")loadDocuments();if(v==="admin")renderAdminOverview();
}
function loadRevenue(){const closed=data.deals.filter(d=>d.stage==="Closed Won"),active=data.deals.filter(d=>!["Closed Won","Closed Lost"].includes(d.stage));
    const cv=closed.reduce((s,d)=>s+(+d.value||0),0),av=active.reduce((s,d)=>s+(+d.value||0),0);
    $("rev-count").textContent=closed.length;$("rev-value").textContent=money(cv);$("rev-active").textContent=money(av);$("rev-commission").textContent=money(cv*.03);
    $("revenue-table").innerHTML=closed.map(d=>`<tr><td>${esc(d.title)}</td><td>${esc(d.client)}</td><td>${money(d.value)}</td><td>${esc(d.stage)}</td></tr>`).join("")||'<tr><td colspan="4" class="empty-state">No closed deals yet.</td></tr>';
}
function loadMessages(){
    const recipientSelect=$("message-recipient");
    const selectedRecipient=recipientSelect.value;
    const recipients=users.filter(u=>u.username!==me.username);
<<<<<<< HEAD
    const attachmentSelect=$("message-attachments");
    if(attachmentSelect){
        const selected=[...attachmentSelect.selectedOptions].map(option=>option.value);
        attachmentSelect.innerHTML=imageLibrary.map(image=>`<option value="${image.id}">${esc(image.name)}</option>`).join("");
        [...attachmentSelect.options].forEach(option=>option.selected=selected.includes(option.value));
    }
    recipientSelect.innerHTML=recipients.map(u=>`<option value="${esc(u.username)}">${esc(u.full_name)} (${esc(u.role)})</option>`).join("");
    recipientSelect.disabled=recipients.length===0;
    if(recipients.some(u=>u.username===selectedRecipient))recipientSelect.value=selectedRecipient;
    const sendButton=$("message-form").querySelector("button[type='submit']");
    if(sendButton)sendButton.disabled=recipients.length===0;
    const messages=data.messages.filter(m=>me.role==="admin"?String(m.recipient||"").trim().toLowerCase()===String(me.username||"").trim().toLowerCase():(m.sender===me.username||m.recipient===me.username)).slice().sort((a,b)=>String(b.sent_at||"").localeCompare(String(a.sent_at||""))||Number(b.id)-Number(a.id));
    const latestSent=messages.find(m=>m.sender===me.username);
    $("message-list").innerHTML=messages.map(m=>`<div class="compact-item message-row ${m.recipient===me.username&&!m.read?"unread-message":""}"><div><strong>${esc(m.subject||"Message")} · ${esc(m.sender)} → ${esc(m.recipient)} ${m.recipient===me.username&&!m.read?'<span class="unread-label">NEW</span>':""}</strong><small>${esc(m.body)} · ${esc(m.sent_at)}${m.attachment_ids?.length?`<br>Photos: ${m.attachment_ids.map(id=>esc(imageById(id)?.name||`Image ${id}`)).join(", ")}`:""}</small>${m.sender===me.username&&latestSent&&String(m.id)===String(latestSent.id)?'<button type="button" class="row-action" data-undo-message>Undo send</button>':""}</div></div>`).join("")||'<div class="empty-state">Your inbox is empty. Messages you send or receive will appear here.</div>';
    const redo=$("redo-message-button");
    if(redo)redo.disabled=!messageHistory.canRedo;
=======
    recipientSelect.innerHTML=recipients.map(u=>`<option value="${esc(u.username)}">${esc(u.full_name)} (${esc(u.role)})</option>`).join("");
    recipientSelect.disabled=recipients.length===0;
    if(recipients.some(u=>u.username===selectedRecipient))recipientSelect.value=selectedRecipient;
    const sendButton=$("message-form").querySelector("button");
    if(sendButton)sendButton.disabled=recipients.length===0;
    const messages=data.messages.filter(m=>m.sender===me.username||m.recipient===me.username).slice().sort((a,b)=>String(b.sent_at||"").localeCompare(String(a.sent_at||""))||Number(b.id)-Number(a.id));
    $("message-list").innerHTML=messages.map(m=>`<div class="compact-item message-row ${m.recipient===me.username&&!m.read?"unread-message":""}"><div><strong>${esc(m.subject||"Message")} · ${esc(m.sender)} → ${esc(m.recipient)} ${m.recipient===me.username&&!m.read?'<span class="unread-label">NEW</span>':""}</strong><small>${esc(m.body)} · ${esc(m.sent_at)}</small></div></div>`).join("")||'<div class="empty-state">Your inbox is empty. Messages you send or receive will appear here.</div>';
>>>>>>> origin/G5SPWSU-Phase3
}
function loadDocuments(){$("document-list").innerHTML=data.documents.map(d=>`<div class="compact-item"><div><strong>${esc(d.filename)}</strong><small>${esc(d.description)} · uploaded by ${esc(d.owner)}<br><a href="${d.dataUrl}" download="${esc(d.filename)}">Download</a></small></div><button class="row-action" data-doc-del="${d.id}">Delete</button></div>`).join("")||'<div class="empty-state">No documents uploaded.</div>';}
function adminTable(title, description, rows, columns, collection){
    const body=rows.length?rows.map(row=>`<tr>${columns.map(([key,label,format])=>`<td>${format?format(row[key],row):esc(row[key]??"—")}</td>`).join("")}<td><button class="admin-delete-button" data-admin-delete="${collection}" data-id="${esc(row.id)}">Remove</button></td></tr>`).join(""):`<tr><td colspan="${columns.length+1}" class="empty-state">No records in this table.</td></tr>`;
    return `<section class="panel admin-database-panel"><div class="panel-heading"><div><h2>${title} <span class="admin-record-count">${rows.length}</span></h2><p>${description}</p></div><button class="admin-clear-button" data-admin-clear="${collection}" ${rows.length?"":"disabled"}>Clear all</button></div><div class="table-wrap"><table class="data-table"><thead><tr>${columns.map(([,label])=>`<th>${label}</th>`).join("")}<th>Manage</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
}
function renderAdminOverview(){
    if(me.role!=="admin")return;
<<<<<<< HEAD
    const alertHost=$("admin-alerts");
    if(alertHost){
        const escalations=data.messages.filter(message=>message.recipient===me.username&&message.subject==="Deal escalated"&&!message.read);
        alertHost.innerHTML=escalations.length?`<section class="panel"><h2>Administrator alerts (${escalations.length})</h2>${escalations.map(message=>`<p><strong>${esc(message.subject)}</strong> — ${esc(message.body)} <small>${esc(message.sent_at)}</small></p>`).join("")}</section>`:"";
    }
=======
>>>>>>> origin/G5SPWSU-Phase3
    const collections=[
        ["Accounts",users], ["Properties",data.properties], ["Deals",data.deals],
        ["Tasks records",data.tasks], ["Calendar events",data.events], ["Messages",data.messages],
        ["Documents",data.documents], ["Activity entries",data.activity]
    ];
    $("admin-database-summary").innerHTML=collections.map(([label,rows])=>`<article class="metric-card"><div class="metric-top">${label}</div><div class="metric-value">${rows.length}</div><div class="metric-foot">Records in database</div></article>`).join("");
    $("admin-user-list").innerHTML=`<table class="data-table"><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Email</th><th>Company</th><th>Manage</th></tr></thead><tbody>${users.map(u=>`<tr><td>${esc(u.full_name||"—")}</td><td>${esc(u.username)}</td><td><span class="tag">${esc(u.role)}</span></td><td>${esc(u.email||"—")}</td><td>${esc(u.company||"—")}</td><td><button class="admin-delete-button" data-admin-user-delete="${esc(u.username)}" ${u.username===me.username?"disabled title=\"Current account\"":""}>Remove</button></td></tr>`).join("")||'<tr><td colspan="6" class="empty-state">No accounts found.</td></tr>'}</tbody></table>`;
    const sections=[];
    sections.push(adminTable("Contacts","All client and lead records stored in the database.",data.contacts,[["id","ID"],["name","Name"],["email","Email"],["phone","Phone"],["role","Type"],["owner_username","Assigned owner"]],"contacts"));
    sections.push(adminTable("Property listings","All property records, including ownership and listing status.",data.properties,[["id","ID"],["address","Address"],["city","Location"],["property_type","Type"],["price","Price",v=>money(v)],["status","Status"],["owner_username","Posted by"]],"properties"));
    sections.push(adminTable("Deal records","Stored deal information for administrative visibility.",data.deals,[["id","ID"],["title","Deal"],["client","Client"],["property_address","Property"],["value","Value",v=>money(v)],["stage","Stage"],["owner_username","Agent"]],"deals"));
    sections.push(adminTable("Task records","Task data is displayed as database records only; no task workflow is provided in the admin area.",data.tasks,[["id","ID"],["title","Task"],["related_to","Related record"],["due_date","Due date"],["priority","Priority"],["status","Status"],["owner_username","Owner"]],"tasks"));
    sections.push(adminTable("Calendar event records","Scheduled event data stored in the database.",data.events,[["id","ID"],["title","Event"],["event_date","Date"],["location","Location"],["attendee","Attendee"],["owner_username","Owner"]],"events"));
<<<<<<< HEAD
    sections.push(adminTable("Message log","All messages across accounts are retained here for administrator overview and audit visibility. Messenger only displays messages addressed to the administrator.",data.messages,[["id","ID"],["sender","From"],["recipient","To"],["subject","Subject"],["body","Message"],["sent_at","Sent"]],"messages"));
=======
    sections.push(adminTable("Messages","Message metadata and content stored in the database.",data.messages,[["id","ID"],["sender","From"],["recipient","To"],["subject","Subject"],["body","Message"],["sent_at","Sent"]],"messages"));
>>>>>>> origin/G5SPWSU-Phase3
    sections.push(adminTable("Documents","Stored document records (file contents are retained in the database).",data.documents,[["id","ID"],["filename","File name"],["description","Description"],["owner","Uploaded by"],["uploaded_at","Uploaded"]],"documents"));
    sections.push(adminTable("Activity log","Recorded actions and system activity.",data.activity,[["id","ID"],["message","Activity"],["created_at","Date"]],"activity"));
    $("admin-record-sections").innerHTML=sections.join("");
}
document.addEventListener("click",e=>{
    const n=e.target.closest("[data-view]");if(n){e.preventDefault();show(n.dataset.view);return;}
    const g=e.target.closest("[data-go]");if(g){show(g.dataset.go);return;}
    const a=e.target.closest("[data-add]");if(a){openForm(a.dataset.add);return;}
    const ed=e.target.closest("[data-edit]");if(ed){const t=ed.dataset.edit,table={deal:"deals",contact:"contacts",property:"properties",task:"tasks",event:"events"}[t];const item=data[table].find(x=>x.id==ed.dataset.id);if(item)openForm(t,item);return;}
    const del=e.target.closest("[data-del]");if(del&&confirm("Delete this record?")){const table=del.dataset.del;const recordId=del.dataset.id;if(table==="properties"){
        api(`/api/properties/${Number(recordId)}`,{method:"DELETE"}).then(()=>{data.properties=data.properties.filter(x=>String(x.id)!==String(recordId));render();toast("Property listing deleted.");}).catch(error=>toast(`Property could not be deleted: ${error.message}`));return;
    }data[table]=data[table].filter(x=>x.id!=recordId);log(`Deleted ${table.slice(0,-1)} #${recordId}`);persist();render();toast("Record deleted.");return;}
    const dd=e.target.closest("[data-doc-del]");if(dd&&confirm("Delete this document?")){data.documents=data.documents.filter(x=>x.id!=dd.dataset.docDel);persist();loadDocuments();toast("Document deleted.");}
});
document.addEventListener("change",e=>{
    if(e.target.id==="existing-client-select"){
        const account=users.find(u=>u.username===e.target.value);
        if(account){
            const fields=$("form-fields");
            for(const [name,value] of [["name",account.full_name],["email",account.email],["phone",account.phone]]){
                const input=fields.querySelector(`[name="${name}"]`);if(input)input.value=value||"";
            }
            const role=fields.querySelector('[name="role"]');if(role)role.value="Client";
        }
    }
<<<<<<< HEAD
    if(e.target.matches("[data-stage]")){const d=data.deals.find(x=>x.id==e.target.dataset.stage);if(!d)return;const next=e.target.value;if(!canTransitionDeal(d.stage,next,me.role)){toast(`That transition is not allowed: ${d.stage} → ${next}.`);render();return;}undoStack.push({...d});redoStack=[];lastDealId=d.id;d.stage=next;d.updated_at=stamp();log(`Moved ${d.title} to ${d.stage}`);if(next==="Escalated"){users.filter(u=>u.role==="admin").forEach(admin=>data.messages.unshift({id:Date.now()+Math.floor(Math.random()*100000),sender:me.username,recipient:admin.username,subject:"Deal escalated",body:`${d.title} was escalated and requires administrator review.`,sent_at:stamp(),read:false}));}persist();render();toast("Deal stage updated.");}
    if(e.target.matches("[data-task-status]")){const t=data.tasks.find(x=>x.id==e.target.dataset.taskStatus);if(t){t.status=e.target.value;persist();render();}}
});
$("export-json-button").onclick=()=>{
    if(me.role!=="admin")return toast("Administrator access is required for a full export.");
    const payload={exportedAt:new Date().toISOString(),application:"Clearpath CRM",state:data,users:users.map(({username,role,full_name,email})=>({username,role,full_name,email}))};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=`clearpath-crm-export-${new Date().toISOString().slice(0,10)}.json`;link.click();URL.revokeObjectURL(url);
};
$("message-list").addEventListener("click",async e=>{
    if(!e.target.matches("[data-undo-message]"))return;
    if(!messageHistory.undo())return toast("There is no message send to undo.");
    const restored=messageOriginator.state;
    const keep=data.messages.filter(message=>message.sender!==me.username);
    data.messages=[...restored,...keep];
    try{await persist();loadMessages();refreshMessageAlerts(false);toast("Last message send undone.");}
    catch(error){toast(`Undo failed: ${error.message}`);}
});
$("redo-message-button").onclick=async()=>{
    if(!messageHistory.redo())return toast("There is no message send to redo.");
    const restored=messageOriginator.state;
    const keep=data.messages.filter(message=>message.sender!==me.username);
    data.messages=[...restored,...keep];
    try{await persist();loadMessages();refreshMessageAlerts(false);toast("Message send restored.");}
    catch(error){toast(`Redo failed: ${error.message}`);}
};
=======
    if(e.target.matches("[data-stage]")){const d=data.deals.find(x=>x.id==e.target.dataset.stage);if(!d)return;undoStack.push({...d});redoStack=[];lastDealId=d.id;d.stage=e.target.value;d.updated_at=stamp();log(`Moved ${d.title} to ${d.stage}`);persist();render();toast("Deal stage updated.");}
    if(e.target.matches("[data-task-status]")){const t=data.tasks.find(x=>x.id==e.target.dataset.taskStatus);if(t){t.status=e.target.value;persist();render();}}
});
>>>>>>> origin/G5SPWSU-Phase3
$("record-form").addEventListener("submit",saveRecord);$("close-modal").onclick=closeForm;$("cancel-modal").onclick=closeForm;
$("contact-search").oninput=renderContacts;$("property-search").oninput=renderProperties;$("property-filter").onchange=renderProperties;$("agents-search").oninput=renderAgents;
$("undo-btn").onclick=()=>{if(!undoStack.length)return toast("Nothing to undo.");const old=undoStack.pop(),d=data.deals.find(x=>x.id===old.id);if(!d)return;redoStack.push({...d});Object.assign(d,old);persist();render();toast("Last deal change undone.");};
$("redo-btn").onclick=()=>{if(!redoStack.length)return toast("Nothing to redo.");const next=redoStack.pop(),d=data.deals.find(x=>x.id===next.id);if(!d)return;undoStack.push({...d});Object.assign(d,next);persist();render();toast("Last deal change restored.");};
$("logout-button").onclick=async()=>{try{await api("/api/logout",{method:"POST"});}catch{}localStorage.removeItem(SESSION);location.href="login.html";};
$("profile-form").onsubmit=async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));if(me.role==="client")p.company="";try{const result=await api(`/api/users/${encodeURIComponent(me.username)}`,{method:"PUT",body:JSON.stringify(p)});me=result.user;users=users.map(u=>u.username===me.username?me:u);$("sidebar-name").textContent=me.full_name;renderProfileAvatar();toast("Profile updated in SQLite.");}catch(error){toast(error.message);}};
$("password-form").onsubmit=async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));try{await api("/api/change-password",{method:"POST",body:JSON.stringify(p)});e.target.reset();toast("Password updated in SQLite.");}catch(error){toast(error.message);}};
document.addEventListener("click",async e=>{
    const remove=e.target.closest("[data-admin-delete]");
    const clear=e.target.closest("[data-admin-clear]");
    const removeUser=e.target.closest("[data-admin-user-delete]");
    if(me.role!=="admin"||(!remove&&!clear&&!removeUser))return;
    if(remove){
        const collection=remove.dataset.adminDelete,id=remove.dataset.id;
        if(!confirm(`Remove ${collection.slice(0,-1)} #${id}? This permanently deletes the database record.`))return;
        if(prompt("Verification required: type DELETE to confirm this removal.")!=="DELETE")return toast("Removal cancelled; verification did not match.");
        try{const result=await api(`/api/admin/records/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,{method:"DELETE"});
            if(result.deleted!==1)throw new Error("The server did not verify exactly one removed record.");
            if(collection==="images"){imageLibrary=imageLibrary.filter(item=>String(item.id)!==String(id));renderImageLibrary();}
            else if(Array.isArray(data[collection]))data[collection]=data[collection].filter(item=>String(item.id)!==String(id));
            render();renderAdminOverview();toast("Record removed and database response verified.");
        }catch(error){toast(error.message);}return;
    }
    if(clear){
        const collection=clear.dataset.adminClear;
        if(!confirm(`Clear every ${collection} record? This cannot be undone.`))return;
        if(prompt(`Final verification: type CLEAR ${collection.toUpperCase()} to permanently remove all records.`)!==`CLEAR ${collection.toUpperCase()}`)return toast("Bulk removal cancelled; verification did not match.");
        try{const result=await api(`/api/admin/collections/${encodeURIComponent(collection)}`,{method:"DELETE"});
            if(collection==="images"){imageLibrary=[];renderImageLibrary();}else data[collection]=[];
            render();renderAdminOverview();toast(`${result.deleted} ${collection} records removed.`);
        }catch(error){toast(error.message);}return;
    }
    if(removeUser){
        const username=removeUser.dataset.adminUserDelete;
        if(!confirm(`Permanently remove account ${username}?`))return;
        if(prompt(`Verification required: type the username ${username} to confirm account deletion.`)!==username)return toast("Account removal cancelled; verification did not match.");
        try{await api(`/api/admin/users/${encodeURIComponent(username)}`,{method:"DELETE"});users=users.filter(account=>account.username!==username);renderAdminOverview();toast("Account removed from the database.");}catch(error){toast(error.message);}
    }
});
$("user-form").onsubmit=async e=>{e.preventDefault();if(me.role!=="admin")return toast("Admin account required.");const p=Object.fromEntries(new FormData(e.target));try{const result=await api("/api/users",{method:"POST",body:JSON.stringify(p)});users.push(result.user);e.target.reset();renderAdminOverview();toast("User account saved to SQLite.");}catch(error){toast(error.message);}};
<<<<<<< HEAD
$("message-form").onsubmit=async e=>{
    e.preventDefault();
    const p=Object.fromEntries(new FormData(e.target));
    p.attachment_ids=[...e.target.elements.attachment_ids.selectedOptions].map(option=>Number(option.value));
    if(!p.recipient_id)return toast("No recipient is available yet.");
    const outgoing=data.messages.filter(message=>message.sender===me.username);
    messageOriginator.state=outgoing;
    messageHistory.checkpoint();
    const message={id:Date.now(),sender:me.username,recipient:p.recipient_id,subject:p.subject,body:p.body,sent_at:stamp(),read:false};
    messageOriginator.state=[...outgoing,message];
    data.messages.unshift(message);
    try{await persist();e.target.reset();loadMessages();refreshMessageAlerts(false);messageSubject.notify({type:"sent",message});}
    catch(error){data.messages=data.messages.filter(item=>String(item.id)!==String(message.id));messageOriginator.state=outgoing;toast(`Message could not be sent: ${error.message}`);}
};
=======
$("message-form").onsubmit=async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));if(!p.recipient_id)return toast("No recipient is available yet.");data.messages.unshift({id:Date.now(),sender:me.username,recipient:p.recipient_id,subject:p.subject,body:p.body,sent_at:stamp(),read:false});try{await persist();e.target.reset();loadMessages();refreshMessageAlerts(false);toast("Message sent.");}catch(error){toast(`Message could not be sent: ${error.message}`);}};
>>>>>>> origin/G5SPWSU-Phase3
$("document-form").onsubmit=e=>{e.preventDefault();const file=e.target.elements.file.files[0];if(!file)return;if(file.size>12*1024*1024)return toast("File exceeds 12 MB.");const reader=new FileReader();reader.onload=()=>{data.documents.unshift({id:Date.now(),owner:me.full_name,filename:file.name,description:e.target.elements.description.value,dataUrl:reader.result});try{persist();e.target.reset();loadDocuments();toast("Document saved to the local SQL database.");}catch(err){toast("Browser storage is full. Try a smaller file.");}};reader.readAsDataURL(file);};
$("message-alert-button").onclick=()=>show("messages");
$("profile-image-select").onchange=updateProfilePreview;
$("profile-image-upload").onchange=async e=>{try{const image=await storeImageFile(e.target.files[0]);refreshImageSelectors();$("profile-image-select").value=String(image.id);updateProfilePreview();renderImageLibrary();toast("Image uploaded to your private image library.");}catch(err){toast(err.message);}e.target.value="";};
document.addEventListener("change",async e=>{
    if(e.target.matches('#form-fields select[name="image_id"]'))updatePropertyPreview();
    if(e.target.id==="property-image-upload"){try{const image=await storeImageFile(e.target.files[0]);refreshImageSelectors();const select=document.querySelector('#form-fields select[name="image_id"]');if(select)select.value=String(image.id);updatePropertyPreview();renderImageLibrary();toast("Property image uploaded to your private image library.");}catch(err){toast(err.message);}e.target.value="";}
});
document.addEventListener("click",async e=>{
    const del=e.target.closest("[data-image-delete]");
    if(del&&confirm("Remove this image from the shared image library? Existing profiles/listings using it will no longer display it.")){
        try{
            await api(`/api/images/${del.dataset.imageDelete}`,{method:"DELETE"});
            imageLibrary=imageLibrary.filter(i=>i.id!=del.dataset.imageDelete);
            refreshImageSelectors();
            renderImageLibrary();
            renderProperties();
            toast("Image deleted from SQLite.");
        }catch(error){
            toast(error.message);
        }
    }
});
init();
})();