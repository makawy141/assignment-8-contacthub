var addContactBtn = document.getElementById("addContactBtn");
var saveContactBtn = document.getElementById("saveContactBtn");
var searchInput = document.getElementById("searchInput");

var nameInput = document.getElementById("nameInput");
var phoneInput = document.getElementById("phoneInput");
var emailInput = document.getElementById("emailInput");
var addressInput = document.getElementById("addressInput");
var groupInput = document.getElementById("groupInput");
var notesInput = document.getElementById("notesInput");
var favoriteInput = document.getElementById("favoriteInput");
var emergencyInput = document.getElementById("emergencyInput");
var photoInput = document.getElementById("photoInput");
var photoPreview = document.getElementById("photoPreview");
var modalTitle = document.getElementById("modalTitle");

var contactsContainer = document.getElementById("contactsContainer");
var favoritesList = document.getElementById("favoritesList");
var emergencyList = document.getElementById("emergencyList");

var contactModalElement = document.getElementById("contactModal");
var contactModal = new bootstrap.Modal(contactModalElement);

var contactList = loadFromLocalStorage();
var editingIndex = -1;
var currentPhoto = "";
var defaultPhotoIcon = '<i class="fa-solid fa-user"></i>';

addContactBtn.addEventListener("click", openAddModal);
saveContactBtn.addEventListener("click", saveContact);
searchInput.addEventListener("input", searchContacts);
photoInput.addEventListener("change", previewPhoto);

// Enter يحفظ من أي input (مش من الـ textarea)
contactModalElement.addEventListener("keydown", function (e) {
  if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "file" && e.target.type !== "checkbox") {
    e.preventDefault();
    saveContact();
  }
});

// الكيرسور يروح على الاسم أول ما المودال يفتح
contactModalElement.addEventListener("shown.bs.modal", function () {
  nameInput.focus();
});

/* ---------- Storage ---------- */

function loadFromLocalStorage() {
  try {
    var data = JSON.parse(localStorage.getItem("contacts"));
    if (!Array.isArray(data)) return [];

    // نضمن إن كل الحقول موجودة عشان ما يحصلش crash لو الداتا قديمة
    return data.map(function (c) {
      return {
        name: c.name || "",
        phone: c.phone || "",
        email: c.email || "",
        address: c.address || "",
        group: c.group || "",
        notes: c.notes || "",
        isFavorite: !!c.isFavorite,
        isEmergency: !!c.isEmergency,
        photo: c.photo || "",
      };
    });
  } catch (error) {
    return [];
  }
}

function saveToLocalStorage() {
  try {
    localStorage.setItem("contacts", JSON.stringify(contactList));
    return true;
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "Storage full",
      text: "Could not save the data. Try removing some photos or contacts.",
      confirmButtonColor: "#7c3aed",
    });
    return false;
  }
}

/* ---------- Helpers ---------- */

// يمنع كسر الصفحة / XSS لو المستخدم كتب < أو " في أي حقل
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ---------- Modal ---------- */

function openAddModal() {
  editingIndex = -1;
  modalTitle.innerText = "Add New Contact";
  clearForm();
  contactModal.show();
}

function clearForm() {
  nameInput.value = "";
  phoneInput.value = "";
  emailInput.value = "";
  addressInput.value = "";
  groupInput.value = "";
  notesInput.value = "";
  favoriteInput.checked = false;
  emergencyInput.checked = false;
  photoInput.value = "";
  currentPhoto = "";
  photoPreview.innerHTML = defaultPhotoIcon;
}

// بيصغّر الصورة قبل الحفظ عشان localStorage حجمه محدود (~5MB)
function resizeImage(dataUrl, maxSize, callback) {
  var img = new Image();
  img.onload = function () {
    var ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
    var canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * ratio);
    canvas.height = Math.round(img.height * ratio);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    callback(canvas.toDataURL("image/jpeg", 0.8));
  };
  img.onerror = function () {
    callback("");
  };
  img.src = dataUrl;
}

function previewPhoto() {
  var file = photoInput.files[0];
  if (!file) return;

  var reader = new FileReader();
  reader.onload = function () {
    resizeImage(reader.result, 300, function (resized) {
      if (!resized) {
        showError("Please choose a valid image file");
        return;
      }
      currentPhoto = resized;
      photoPreview.innerHTML = '<img src="' + currentPhoto + '" alt="photo" />';
    });
  };
  reader.readAsDataURL(file);
}

/* ---------- Validation ---------- */

function validateForm() {
  var name = nameInput.value.trim();
  var phone = phoneInput.value.trim();
  var email = emailInput.value.trim();

  var nameRegex = /^[A-Za-z؀-ۿ][A-Za-z؀-ۿ .'-]{1,49}$/;
  var phoneRegex = /^01[0125][0-9]{8}$/;
  var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (name === "") return showError("Full name is required");
  if (!nameRegex.test(name)) return showError("Name must contain only letters (2 - 50 characters)");

  if (phone === "") return showError("Phone number is required");
  if (!phoneRegex.test(phone)) return showError("Phone must be a valid Egyptian number (e.g., 01012345678)");

  if (email !== "" && !emailRegex.test(email)) return showError("Please enter a valid email address");

  for (var i = 0; i < contactList.length; i++) {
    if (i === editingIndex) continue;

    if (contactList[i].phone === phone) {
      return showError("This phone number already exists");
    }
    if (email !== "" && contactList[i].email.toLowerCase() === email.toLowerCase()) {
      return showError("This email already exists");
    }
  }

  return true;
}

function showError(message) {
  Swal.fire({ icon: "error", title: "Invalid Data", text: message, confirmButtonColor: "#7c3aed" });
  return false;
}

/* ---------- CRUD ---------- */

function saveContact() {
  if (!validateForm()) return;

  var contact = {
    name: nameInput.value.trim(),
    phone: phoneInput.value.trim(),
    email: emailInput.value.trim(),
    address: addressInput.value.trim(),
    group: groupInput.value,
    notes: notesInput.value.trim(),
    isFavorite: favoriteInput.checked,
    isEmergency: emergencyInput.checked,
    photo: currentPhoto,
  };

  var isEditing = editingIndex !== -1;
  var oldContact = isEditing ? contactList[editingIndex] : null;

  if (isEditing) {
    contactList[editingIndex] = contact;
  } else {
    contactList.push(contact);
  }

  // لو التخزين فشل نرجّع الحالة زي ما كانت
  if (!saveToLocalStorage()) {
    if (isEditing) {
      contactList[editingIndex] = oldContact;
    } else {
      contactList.pop();
    }
    return;
  }

  searchInput.value = "";
  displayAll();
  contactModal.hide();

  Swal.fire({
    icon: "success",
    title: isEditing ? "Updated!" : "Added!",
    text: isEditing ? "Contact has been updated successfully" : "Contact has been added successfully",
    timer: 1600,
    showConfirmButton: false,
  });
}

function editContact(index) {
  var contact = contactList[index];
  editingIndex = index;
  modalTitle.innerText = "Edit Contact";

  nameInput.value = contact.name;
  phoneInput.value = contact.phone;
  emailInput.value = contact.email;
  addressInput.value = contact.address;
  groupInput.value = contact.group;
  notesInput.value = contact.notes;
  favoriteInput.checked = contact.isFavorite;
  emergencyInput.checked = contact.isEmergency;
  photoInput.value = "";
  currentPhoto = contact.photo;
  photoPreview.innerHTML = contact.photo ? '<img src="' + contact.photo + '" alt="photo" />' : defaultPhotoIcon;

  contactModal.show();
}

function deleteContact(index) {
  var contactName = contactList[index].name;

  Swal.fire({
    title: "Are you sure?",
    text: "Do you really want to delete " + contactName + "?",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc3545",
    cancelButtonColor: "#6c757d",
    confirmButtonText: "Yes, delete it",
  }).then(function (result) {
    if (result.isConfirmed) {
      removeContact(index);
    }
  });
}

function removeContact(index) {
  contactList.splice(index, 1);
  saveToLocalStorage();
  displayAll();

  Swal.fire({
    icon: "success",
    title: "Deleted!",
    text: "Contact has been deleted",
    timer: 1300,
    showConfirmButton: false,
  });
}

function toggleFavorite(index) {
  contactList[index].isFavorite = !contactList[index].isFavorite;
  saveToLocalStorage();
  displayAll();
}

function toggleEmergency(index) {
  contactList[index].isEmergency = !contactList[index].isEmergency;
  saveToLocalStorage();
  displayAll();
}

/* ---------- Search ---------- */

function getMatchedIndexes() {
  var term = searchInput.value.trim().toLowerCase();
  var matchedIndexes = [];

  for (var i = 0; i < contactList.length; i++) {
    var contact = contactList[i];
    if (
      contact.name.toLowerCase().includes(term) ||
      contact.phone.includes(term) ||
      contact.email.toLowerCase().includes(term)
    ) {
      matchedIndexes.push(i);
    }
  }

  return matchedIndexes;
}

function searchContacts() {
  displayContacts(getMatchedIndexes());
}

/* ---------- Rendering ---------- */

function getInitials(name) {
  var words = name.trim().split(/\s+/);
  var initials = words[0].charAt(0);
  if (words.length > 1) initials += words[words.length - 1].charAt(0);
  return escapeHtml(initials.toUpperCase());
}

function getAvatar(contact, sizeClass) {
  var content = contact.photo ? '<img src="' + contact.photo + '" alt="photo" />' : getInitials(contact.name);
  return '<div class="avatar ' + sizeClass + '">' + content + "</div>";
}

function getInfoRow(iconClass, softClass, text) {
  return (
    '<div class="info-row">' +
    '<span class="icon-box info-icon ' + softClass + '"><i class="fa-solid ' + iconClass + '"></i></span>' +
    "<span>" + escapeHtml(text) + "</span></div>"
  );
}

function getActionButton(softClass, iconClass, action, isActive, title) {
  var colorClass = isActive ? softClass : "soft-off";
  return '<button type="button" class="action-btn ' + colorClass + '" title="' + title + '" onclick="' + action + '"><i class="fa-solid ' + iconClass + '"></i></button>';
}

function displayContacts(indexes) {
  var html = "";

  if (indexes.length === 0) {
    html =
      '<div class="col-12"><div class="empty-state">' +
      '<div class="icon-box empty-icon"><i class="fa-solid fa-address-book"></i></div>' +
      '<h5 class="empty-title">No contacts found</h5>' +
      '<p class="empty-text">Click "Add Contact" to get started</p></div></div>';
    contactsContainer.innerHTML = html;
    return;
  }

  for (var i = 0; i < indexes.length; i++) {
    var index = indexes[i];
    var contact = contactList[index];

    var starBadge = contact.isFavorite
      ? '<span class="avatar-badge badge-top"><i class="fa-solid fa-star"></i></span>'
      : "";
    var heartBadge = contact.isEmergency
      ? '<span class="avatar-badge badge-bottom"><i class="fa-solid fa-heart-pulse"></i></span>'
      : "";

    var emailRow = contact.email ? getInfoRow("fa-envelope", "soft-purple", contact.email) : "";
    var addressRow = contact.address ? getInfoRow("fa-location-dot", "soft-green", contact.address) : "";

    var groupTag = contact.group ? '<span class="badge tag tag-group">' + escapeHtml(contact.group) + "</span>" : "";
    var emergencyTag = contact.isEmergency
      ? '<span class="badge tag tag-emergency"><i class="fa-solid fa-heart-pulse me-1"></i>Emergency</span>'
      : "";

    var mailButton = contact.email
      ? '<a href="mailto:' + escapeHtml(contact.email) + '" class="action-btn soft-purple" title="Send email"><i class="fa-solid fa-envelope"></i></a>'
      : "";

    html +=
      '<div class="col-md-6"><div class="card app-card contact-card h-100">' +
      '<div class="card-body">' +
      '<div class="d-flex align-items-center gap-3">' +
      '<div class="position-relative">' + getAvatar(contact, "") + starBadge + heartBadge + "</div>" +
      "<div>" +
      '<h5 class="contact-name">' + escapeHtml(contact.name) + "</h5>" +
      '<div class="d-flex align-items-center gap-2"><span class="icon-box info-icon small soft-blue"><i class="fa-solid fa-phone"></i></span>' + escapeHtml(contact.phone) + "</div>" +
      "</div></div>" +
      emailRow +
      addressRow +
      '<div class="d-flex gap-2 mt-3">' + groupTag + emergencyTag + "</div>" +
      "</div>" +
      '<div class="card-footer">' +
      '<div class="d-flex gap-2">' +
      '<a href="tel:' + escapeHtml(contact.phone) + '" class="action-btn soft-green" title="Call"><i class="fa-solid fa-phone"></i></a>' +
      mailButton +
      "</div>" +
      '<div class="d-flex gap-2">' +
      getActionButton("soft-yellow", "fa-star", "toggleFavorite(" + index + ")", contact.isFavorite, "Favorite") +
      getActionButton("soft-red", "fa-heart-pulse", "toggleEmergency(" + index + ")", contact.isEmergency, "Emergency") +
      getActionButton("soft-gray", "fa-pen", "editContact(" + index + ")", true, "Edit") +
      getActionButton("soft-gray", "fa-trash", "deleteContact(" + index + ")", true, "Delete") +
      "</div></div></div></div>";
  }

  contactsContainer.innerHTML = html;
}

function displaySideList(container, listType, emptyMessage, callClass) {
  var html = "";

  for (var i = 0; i < contactList.length; i++) {
    var contact = contactList[i];
    var isInList = listType === "favorites" ? contact.isFavorite : contact.isEmergency;

    if (isInList) {
      html +=
        '<div class="side-item">' +
        getAvatar(contact, "avatar-small") +
        '<div><h6 class="side-name">' + escapeHtml(contact.name) + '</h6><p class="side-phone">' + escapeHtml(contact.phone) + "</p></div>" +
        '<a href="tel:' + escapeHtml(contact.phone) + '" class="side-call ' + callClass + '"><i class="fa-solid fa-phone"></i></a>' +
        "</div>";
    }
  }

  container.innerHTML = html || '<p class="side-empty">' + emptyMessage + "</p>";
}

function updateCounters() {
  var favoritesCount = 0;
  var emergencyCount = 0;

  for (var i = 0; i < contactList.length; i++) {
    if (contactList[i].isFavorite) favoritesCount++;
    if (contactList[i].isEmergency) emergencyCount++;
  }

  document.getElementById("totalCount").innerText = contactList.length;
  document.getElementById("favoritesCount").innerText = favoritesCount;
  document.getElementById("emergencyCount").innerText = emergencyCount;
  document.getElementById("contactsText").innerText = contactList.length;
}

// بيعيد الرسم مع الحفاظ على كلمة البحث الحالية
function displayAll() {
  displayContacts(getMatchedIndexes());
  displaySideList(favoritesList, "favorites", "No favorites yet", "soft-green");
  displaySideList(emergencyList, "emergency", "No emergency contacts", "soft-red");
  updateCounters();
}

displayAll();